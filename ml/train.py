"""
MedRisk AI — ML Training Pipeline
Pulls features from v_feature_set SQL view, trains Logistic Regression + XGBoost,
evaluates performance, and saves models + SHAP explainers.
"""
import json
import os
import pickle
import sqlite3
import warnings
warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (roc_auc_score, classification_report,
                              precision_recall_curve, average_precision_score,
                              brier_score_loss)
import shap

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False
    print("XGBoost not installed — skipping XGB model.")

DB_PATH     = os.path.join(os.path.dirname(__file__), "..", "database", "medrisk.db")
MODELS_DIR  = os.path.join(os.path.dirname(__file__), "models")
REPORTS_DIR = os.path.join(os.path.dirname(__file__), "reports")

os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(REPORTS_DIR, exist_ok=True)

# ── Feature columns (order matters for inference) ────────────────
FEATURE_COLS = [
    "age", "bmi", "heart_rate", "length_of_stay", "icu_flag",
    "diabetes", "hypertension", "chf", "copd", "ckd",
    "comorbidity_count",
    # One-hot encoded admission type (Emergency is reference)
    "adm_Urgent", "adm_Elective", "adm_Other",
    # Gender
    "gender_M"
]

TARGET_COL = "mortality_outcome"


def load_features():
    """Pull feature set directly from the SQL view."""
    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql_query("SELECT * FROM v_feature_set", conn)
    conn.close()
    print(f"Loaded {len(df):,} rows from v_feature_set")

    # ── Feature engineering ───────────────────────────────────────
    # One-hot encode admission_type (Emergency = reference)
    dummies = pd.get_dummies(df["admission_type"], prefix="adm")
    for col in ["adm_Urgent", "adm_Elective", "adm_Other"]:
        if col not in dummies.columns:
            dummies[col] = 0
    df = pd.concat([df, dummies], axis=1)

    # Binary encode gender
    df["gender_M"] = (df["gender"] == "M").astype(int)

    X = df[FEATURE_COLS].copy()
    y = df[TARGET_COL].copy()
    patient_ids = df["patient_id"].values
    return X, y, patient_ids, df


def train_logistic(X_train, y_train):
    """Train calibrated Logistic Regression."""
    base = LogisticRegression(max_iter=1000, C=1.0, random_state=42)
    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", base)
    ])
    calibrated = CalibratedClassifierCV(pipeline, method="sigmoid", cv=5)
    calibrated.fit(X_train, y_train)
    return calibrated


def train_xgb(X_train, y_train):
    """Train XGBoost classifier."""
    scale_pos_weight = (y_train == 0).sum() / (y_train == 1).sum()
    model = XGBClassifier(
        n_estimators=300,
        max_depth=5,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale_pos_weight,
        eval_metric="logloss",
        base_score=0.5,
        random_state=42,
        verbosity=0
    )
    model.fit(X_train, y_train, verbose=False)
    return model


def evaluate_model(name, model, X_test, y_test):
    """Return evaluation metrics dict."""
    y_prob = model.predict_proba(X_test)[:, 1]
    y_pred = (y_prob >= 0.5).astype(int)

    auc = roc_auc_score(y_test, y_prob)
    ap  = average_precision_score(y_test, y_prob)
    brier = brier_score_loss(y_test, y_prob)

    report = classification_report(y_test, y_pred, output_dict=True)

    print(f"\n--- {name} ---")
    print(f"  AUC-ROC:            {auc:.4f}")
    print(f"  Avg Precision (AP): {ap:.4f}")
    print(f"  Brier Score:        {brier:.4f}  (lower = better calibrated)")
    print(f"  Precision (pos):    {report['1']['precision']:.3f}")
    print(f"  Recall (pos):       {report['1']['recall']:.3f}")
    print(f"  F1 (pos):           {report['1']['f1-score']:.3f}")

    return {
        "auc_roc": round(auc, 4),
        "avg_precision": round(ap, 4),
        "brier_score": round(brier, 4),
        "precision_pos": round(report["1"]["precision"], 3),
        "recall_pos": round(report["1"]["recall"], 3),
        "f1_pos": round(report["1"]["f1-score"], 3)
    }


def build_shap_explainer(model, X_train, model_type="lr"):
    """Build and cache SHAP explainer."""
    if model_type == "lr":
        # Use KernelExplainer on a sample for calibrated LR
        background = shap.sample(X_train, 200)
        explainer = shap.KernelExplainer(
            model.predict_proba, background, link="identity"
        )
    else:
        explainer = shap.TreeExplainer(model)
    return explainer


def run():
    print("=" * 55)
    print("  MedRisk AI — ML Training Pipeline")
    print("=" * 55)

    X, y, patient_ids, full_df = load_features()

    X_train, X_test, y_train, y_test, ids_train, ids_test = train_test_split(
        X, y, patient_ids, test_size=0.20, random_state=42, stratify=y
    )
    print(f"\nTrain: {len(X_train):,} | Test: {len(X_test):,}")
    print(f"Positive rate (train): {y_train.mean()*100:.1f}%")

    # ── Logistic Regression ───────────────────────────────────────
    print("\nTraining Logistic Regression...")
    lr_model = train_logistic(X_train, y_train)
    lr_metrics = evaluate_model("Logistic Regression", lr_model, X_test, y_test)

    # ── XGBoost ───────────────────────────────────────────────────
    xgb_metrics = {}
    xgb_model = None
    if XGBOOST_AVAILABLE:
        print("\nTraining XGBoost...")
        xgb_model = train_xgb(X_train.values, y_train.values)
        xgb_metrics = evaluate_model("XGBoost", xgb_model, X_test.values, y_test)

    # ── SHAP Explainer ─────────────────────────────────────────────
    print("\nBuilding SHAP Explainer...")
    shap_explainer = None
    shap_model_type = "lr"

    if xgb_model:
        try:
            shap_explainer = shap.TreeExplainer(xgb_model)
            shap_model_type = "xgb"
            print("  [OK] Built TreeExplainer for XGBoost")
        except Exception as e:
            print(f"  [WARN] TreeExplainer fallback ({e}), building KernelExplainer for LR...")

    if shap_explainer is None:
        background = shap.sample(X_train, 100)
        shap_explainer = shap.KernelExplainer(
            lr_model.predict_proba, background, link="identity"
        )
        shap_model_type = "lr"
        print("  [OK] Built KernelExplainer for Logistic Regression")

    # ── Save models ───────────────────────────────────────────────
    print("\nSaving models...")
    with open(os.path.join(MODELS_DIR, "logistic_model.pkl"), "wb") as f:
        pickle.dump(lr_model, f)
    print("  [OK] logistic_model.pkl")

    if xgb_model:
        with open(os.path.join(MODELS_DIR, "xgb_model.pkl"), "wb") as f:
            pickle.dump(xgb_model, f)
        print("  [OK] xgb_model.pkl")

    with open(os.path.join(MODELS_DIR, "shap_explainer.pkl"), "wb") as f:
        pickle.dump(shap_explainer, f)
    print("  [OK] shap_explainer.pkl")

    # Save feature columns for consistent inference
    with open(os.path.join(MODELS_DIR, "feature_columns.json"), "w") as f:
        json.dump(FEATURE_COLS, f)
    print("  [OK] feature_columns.json")

    # Save model type flag
    with open(os.path.join(MODELS_DIR, "config.json"), "w") as f:
        json.dump({
            "primary_model": shap_model_type,
            "xgboost_available": XGBOOST_AVAILABLE
        }, f)

    # ── Generate risk scores for all patients and save ────────────
    print("\nScoring all patients...")
    if xgb_model:
        all_probs = xgb_model.predict_proba(X.values)[:, 1]
    else:
        all_probs = lr_model.predict_proba(X)[:, 1]

    scores_df = pd.DataFrame({
        "patient_id": patient_ids,
        "risk_score": np.round(all_probs, 4)
    })
    scores_df.to_json(os.path.join(MODELS_DIR, "patient_scores.json"),
                      orient="records", indent=2)
    print("  [OK] patient_scores.json")

    # ── Save evaluation report ────────────────────────────────────
    report = {
        "logistic_regression": lr_metrics,
        "xgboost": xgb_metrics,
        "primary_model_used_for_shap": shap_model_type
    }
    with open(os.path.join(REPORTS_DIR, "evaluation_report.json"), "w") as f:
        json.dump(report, f, indent=2)
    print(f"\n  [OK] evaluation_report.json written to {REPORTS_DIR}")

    print("\n" + "=" * 55)
    print("  Training complete!")
    print("=" * 55)


if __name__ == "__main__":
    run()
