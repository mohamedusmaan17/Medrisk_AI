"""
MedRisk AI — Per-Patient Prediction + SHAP Explainability
Given a patient_id (or raw feature dict), returns risk score + top SHAP factors.
"""
import json
import os
import pickle
import sqlite3

import numpy as np
import pandas as pd
import shap

DB_PATH    = os.path.join(os.path.dirname(__file__), "..", "database", "medrisk.db")
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")


def _load_artifacts():
    with open(os.path.join(MODELS_DIR, "feature_columns.json")) as f:
        feature_cols = json.load(f)
    with open(os.path.join(MODELS_DIR, "config.json")) as f:
        config = json.load(f)

    model_type = config["primary_model"]
    model_file = "xgb_model.pkl" if model_type == "xgb" else "logistic_model.pkl"

    with open(os.path.join(MODELS_DIR, model_file), "rb") as f:
        model = pickle.load(f)
    with open(os.path.join(MODELS_DIR, "shap_explainer.pkl"), "rb") as f:
        explainer = pickle.load(f)

    return model, explainer, feature_cols, model_type


def _patient_to_features(patient_row: dict, feature_cols: list) -> pd.DataFrame:
    """Convert a patient dict (from SQL) to a model-ready feature DataFrame."""
    row = dict(patient_row)

    # One-hot admission type
    adm = row.get("admission_type", "Emergency")
    row["adm_Urgent"]  = 1 if adm == "Urgent"  else 0
    row["adm_Elective"]= 1 if adm == "Elective" else 0
    row["adm_Other"]   = 1 if adm == "Other"    else 0

    # Binary gender
    row["gender_M"] = 1 if row.get("gender") == "M" else 0

    # Comorbidity count
    row["comorbidity_count"] = (
        int(row.get("diabetes", 0)) + int(row.get("hypertension", 0)) +
        int(row.get("chf", 0)) + int(row.get("copd", 0)) + int(row.get("ckd", 0))
    )

    df = pd.DataFrame([row])[feature_cols]
    return df


def get_patient_row(patient_id: int) -> dict | None:
    """Fetch a patient's full feature set from the SQL view."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    row = cur.execute(
        "SELECT * FROM v_feature_set WHERE patient_id = ?", (patient_id,)
    ).fetchone()
    conn.close()
    return dict(row) if row else None


def predict_patient(patient_id: int = None, raw_features: dict = None, top_n: int = 5):
    """
    Predict mortality risk for a patient and return SHAP explanation.

    Args:
        patient_id:   Look up from database.
        raw_features: Provide features directly (for new/unsaved patients).
        top_n:        Number of top SHAP factors to return.

    Returns:
        dict with risk_score, risk_level, shap_factors, patient data
    """
    model, explainer, feature_cols, model_type = _load_artifacts()

    if patient_id is not None:
        patient_data = get_patient_row(patient_id)
        if patient_data is None:
            return {"error": f"Patient {patient_id} not found"}
    elif raw_features is not None:
        patient_data = raw_features
    else:
        return {"error": "Provide patient_id or raw_features"}

    X = _patient_to_features(patient_data, feature_cols)

    # ── Risk score ────────────────────────────────────────────────
    if model_type == "xgb":
        risk_score = float(model.predict_proba(X.values)[:, 1][0])
    else:
        risk_score = float(model.predict_proba(X)[:, 1][0])

    # ── SHAP values ───────────────────────────────────────────────
    if model_type == "xgb":
        shap_values = explainer.shap_values(X.values)
        if isinstance(shap_values, list):
            shap_vals = shap_values[1][0]   # binary: class 1
        else:
            shap_vals = shap_values[0]
    else:
        shap_values = explainer.shap_values(X)
        if isinstance(shap_values, np.ndarray) and shap_values.ndim == 2:
            shap_vals = shap_values[0]
        else:
            shap_vals = np.array(shap_values[0]).flatten()

    # ── Top contributing factors ──────────────────────────────────
    shap_pairs = list(zip(feature_cols, shap_vals, X.iloc[0].values))
    shap_pairs.sort(key=lambda x: abs(x[1]), reverse=True)
    top_factors = [
        {
            "feature": name,
            "shap_value": round(float(sv), 4),
            "feature_value": float(fv),
            "direction": "increases risk" if sv > 0 else "decreases risk",
            "label": _feature_label(name, fv)
        }
        for name, sv, fv in shap_pairs[:top_n]
    ]

    # ── Risk level ────────────────────────────────────────────────
    if risk_score >= 0.75:
        risk_level = "CRITICAL"
    elif risk_score >= 0.50:
        risk_level = "HIGH"
    elif risk_score >= 0.30:
        risk_level = "MODERATE"
    else:
        risk_level = "LOW"

    return {
        "patient_id": patient_id,
        "risk_score": round(risk_score, 4),
        "risk_score_pct": round(risk_score * 100, 1),
        "risk_level": risk_level,
        "shap_factors": top_factors,
        "patient_data": {k: v for k, v in patient_data.items()
                         if k not in ("true_risk",)}
    }


def _feature_label(name: str, value: float) -> str:
    """Human-readable label for a feature + its value."""
    labels = {
        "age": f"Age {int(value)}",
        "bmi": f"BMI {value:.1f}",
        "heart_rate": f"HR {int(value)} bpm",
        "length_of_stay": f"LOS {int(value)} days",
        "icu_flag": "ICU Admission" if value else "Non-ICU",
        "diabetes": "Diabetes" if value else "No Diabetes",
        "hypertension": "Hypertension" if value else "No Hypertension",
        "chf": "CHF" if value else "No CHF",
        "copd": "COPD" if value else "No COPD",
        "ckd": "CKD" if value else "No CKD",
        "comorbidity_count": f"{int(value)} Comorbidities",
        "adm_Urgent": "Urgent Admission" if value else "",
        "adm_Elective": "Elective Admission" if value else "",
        "adm_Other": "Other Admission" if value else "",
        "gender_M": "Male" if value else "Female",
    }
    return labels.get(name, f"{name}={value}")


if __name__ == "__main__":
    import sys
    pid = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    result = predict_patient(patient_id=pid)
    print(json.dumps(result, indent=2))
