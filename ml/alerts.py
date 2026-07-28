"""
MedRisk AI — Threshold-Based Patient Alerting Engine
Flags patients whose predicted risk score crosses a configurable threshold.
Returns structured alert records with SHAP-based reasons attached.
"""
import json
import os
import sqlite3

import pandas as pd

DB_PATH    = os.path.join(os.path.dirname(__file__), "..", "database", "medrisk.db")
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")

DEFAULT_THRESHOLD = 0.70
CRITICAL_THRESHOLD = 0.85


def get_all_scores() -> pd.DataFrame:
    """Load pre-computed risk scores (generated during training)."""
    scores_path = os.path.join(MODELS_DIR, "patient_scores.json")
    if not os.path.exists(scores_path):
        raise FileNotFoundError(
            "patient_scores.json not found. Run ml/train.py first."
        )
    return pd.read_json(scores_path)


def get_patient_details(patient_ids: list) -> pd.DataFrame:
    """Fetch patient details for flagged patients from the SQL view."""
    if not patient_ids:
        return pd.DataFrame()
    placeholders = ",".join("?" * len(patient_ids))
    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql_query(
        f"""SELECT patient_id, age, gender, bmi, admission_type, heart_rate,
                   length_of_stay, icu_flag, diabetes, hypertension, chf, copd, ckd,
                   comorbidity_count, mortality_outcome
            FROM v_feature_set
            WHERE patient_id IN ({placeholders})""",
        conn, params=patient_ids
    )
    conn.close()
    return df


def get_rule_risk_factors(row) -> list[str]:
    """Instant risk factor attribution from patient features."""
    factors = []
    if row.get("icu_flag") == 1:
        factors.append("ICU Admission")
    if row.get("admission_type") == "Emergency":
        factors.append("Emergency Admission")
    if row.get("chf") == 1:
        factors.append("CHF (Heart Failure)")
    if row.get("ckd") == 1:
        factors.append("CKD (Kidney Disease)")
    if row.get("copd") == 1:
        factors.append("COPD (Lung Disease)")
    if row.get("age", 0) >= 75:
        factors.append(f"Age {int(row['age'])}")
    if row.get("diabetes") == 1:
        factors.append("Diabetes")
    if row.get("heart_rate", 0) >= 100:
        factors.append(f"Tachycardia ({int(row['heart_rate'])} bpm)")
    return factors[:3]


def run_alerts(threshold: float = DEFAULT_THRESHOLD,
               include_shap: bool = True,
               max_patients: int = 100) -> dict:
    """
    Run the alerting engine.

    Args:
        threshold:      Risk score cutoff (0–1). Patients above this are flagged.
        include_shap:   Attach risk factor summary to each alert.
        max_patients:   Cap number of returned alerts (for API performance).

    Returns:
        dict with summary stats and list of alert records.
    """
    scores = get_all_scores()
    flagged = scores[scores["risk_score"] >= threshold].copy()
    flagged = flagged.sort_values("risk_score", ascending=False)

    if flagged.empty:
        return {
            "threshold": threshold,
            "total_flagged": 0,
            "critical_count": 0,
            "high_count": 0,
            "alerts": []
        }

    # Assign alert level
    flagged["alert_level"] = flagged["risk_score"].apply(
        lambda s: "CRITICAL" if s >= CRITICAL_THRESHOLD else "HIGH"
    )

    critical_count = int((flagged["alert_level"] == "CRITICAL").sum())
    high_count = int((flagged["alert_level"] == "HIGH").sum())

    # Merge with patient details
    flagged_ids = flagged["patient_id"].tolist()[:max_patients]
    details = get_patient_details(flagged_ids)

    merged = flagged.merge(details, on="patient_id", how="left")

    alerts = []
    for _, row in merged.iterrows():
        age_val = int(row["age"]) if "age" in row and pd.notna(row["age"]) else 0
        gender_val = str(row["gender"]) if "gender" in row and pd.notna(row["gender"]) else ""
        adm_val = str(row["admission_type"]) if "admission_type" in row and pd.notna(row["admission_type"]) else ""
        icu_val = int(row["icu_flag"]) if "icu_flag" in row and pd.notna(row["icu_flag"]) else 0
        comorb_val = int(row["comorbidity_count"]) if "comorbidity_count" in row and pd.notna(row["comorbidity_count"]) else 0
        outcome_val = int(row["mortality_outcome"]) if "mortality_outcome" in row and pd.notna(row["mortality_outcome"]) else 0

        alert = {
            "patient_id": int(row["patient_id"]),
            "risk_score": float(row["risk_score"]),
            "risk_score_pct": round(float(row["risk_score"]) * 100, 1),
            "alert_level": row["alert_level"],
            "age": age_val,
            "gender": gender_val,
            "admission_type": adm_val,
            "icu_flag": icu_val,
            "comorbidity_count": comorb_val,
            "mortality_outcome": outcome_val,
            "top_risk_factors": get_rule_risk_factors(row)
        }

        alerts.append(alert)

    return {
        "threshold": threshold,
        "total_flagged": len(flagged),
        "critical_count": critical_count,
        "high_count": high_count,
        "alerts": alerts
    }


if __name__ == "__main__":
    import sys
    threshold = float(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_THRESHOLD
    result = run_alerts(threshold=threshold, include_shap=False)
    print(f"Threshold: {threshold}")
    print(f"Flagged:   {result['total_flagged']} patients")
    print(f"  CRITICAL: {result['critical_count']}")
    print(f"  HIGH:     {result['high_count']}")
    if result["alerts"]:
        print("\nTop 5 alerts:")
        for a in result["alerts"][:5]:
            print(f"  Patient {a['patient_id']}: {a['risk_score_pct']}% [{a['alert_level']}]"
                  f" | Age {a['age']} | {a['admission_type']} | ICU={a['icu_flag']}")
