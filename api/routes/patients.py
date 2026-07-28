"""MedRisk AI — Patient Routes"""
import json
import os
from fastapi import APIRouter, HTTPException, Query

from api.db import query_all, query_one

router = APIRouter(prefix="/api/patients", tags=["patients"])

MODELS_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "ml", "models")

# Cache scores in memory at startup
_scores_cache: dict[int, float] = {}


def _load_scores():
    global _scores_cache
    if not _scores_cache:
        path = os.path.join(MODELS_DIR, "patient_scores.json")
        if os.path.exists(path):
            with open(path) as f:
                data = json.load(f)
            _scores_cache = {int(r["patient_id"]): float(r["risk_score"]) for r in data}
    return _scores_cache


def _risk_level(score: float) -> str:
    if score >= 0.75: return "CRITICAL"
    if score >= 0.50: return "HIGH"
    if score >= 0.30: return "MODERATE"
    return "LOW"


@router.get("")
def list_patients(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    search: str = Query("", description="Search by patient_id"),
    admission_type: str = Query("", description="Filter by admission type"),
    icu_only: bool = Query(False),
    min_risk: float = Query(0.0, ge=0.0, le=1.0),
    sort_by: str = Query("risk_score", description="risk_score | age | patient_id"),
    sort_dir: str = Query("desc", description="asc | desc"),
):
    """Paginated, filterable patient list with risk scores attached."""
    scores = _load_scores()

    conditions = []
    params = []

    if search:
        try:
            pid = int(search)
            conditions.append("patient_id = ?")
            params.append(pid)
        except ValueError:
            pass

    if admission_type:
        conditions.append("admission_type = ?")
        params.append(admission_type)

    if icu_only:
        conditions.append("icu_flag = 1")

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    rows = query_all(
        f"""SELECT patient_id, age, gender, bmi, admission_type, heart_rate,
                   length_of_stay, icu_flag, diabetes, hypertension, chf, copd, ckd,
                   comorbidity_count, mortality_outcome, true_risk
            FROM v_feature_set {where}""",
        params
    )

    # Attach ML risk scores and filter by min_risk
    for r in rows:
        r["risk_score"] = scores.get(r["patient_id"], r.get("true_risk", 0.0))
        r["risk_level"] = _risk_level(r["risk_score"])

    rows = [r for r in rows if r["risk_score"] >= min_risk]

    # Sort
    reverse = sort_dir.lower() == "desc"
    sort_key = "risk_score" if sort_by == "risk_score" else sort_by
    rows.sort(key=lambda x: x.get(sort_key, 0), reverse=reverse)

    total = len(rows)
    start = (page - 1) * page_size
    end = start + page_size

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
        "patients": rows[start:end]
    }


from pydantic import BaseModel, Field

class PatientCreate(BaseModel):
    age: int = Field(..., ge=18, le=120)
    gender: str = Field(..., pattern="^(M|F)$")
    bmi: float = Field(..., ge=10.0, le=80.0)
    admission_type: str = Field(..., pattern="^(Emergency|Urgent|Elective|Other)$")
    heart_rate: int = Field(..., ge=30, le=220)
    length_of_stay: int = Field(..., ge=1, le=180)
    icu_flag: int = Field(..., ge=0, le=1)
    diabetes: int = Field(0, ge=0, le=1)
    hypertension: int = Field(0, ge=0, le=1)
    chf: int = Field(0, ge=0, le=1)
    copd: int = Field(0, ge=0, le=1)
    ckd: int = Field(0, ge=0, le=1)
    mortality_outcome: int = Field(0, ge=0, le=1)


@router.post("", status_code=201)
def create_patient(body: PatientCreate):
    """
    Admit a new patient into the hospital database and calculate
    real-time ML mortality risk score + SHAP explanation.
    """
    import sys
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
    from ml.predict import predict_patient
    from api.db import get_db

    with get_db() as conn:
        cur = conn.cursor()
        
        # Get next patient_id
        row = cur.execute("SELECT COALESCE(MAX(patient_id), 0) + 1 FROM patients").fetchone()
        new_id = row[0]

        # 1. Insert patient
        cur.execute(
            "INSERT INTO patients (patient_id, age, gender, bmi) VALUES (?, ?, ?, ?)",
            (new_id, body.age, body.gender, body.bmi)
        )

        # 2. Insert admission
        cur.execute(
            """INSERT INTO admissions (admission_id, patient_id, admission_type, heart_rate, length_of_stay, icu_flag)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (new_id, new_id, body.admission_type, body.heart_rate, body.length_of_stay, body.icu_flag)
        )

        # 3. Insert comorbidities
        cur.execute(
            """INSERT INTO comorbidities (comorbidity_id, patient_id, diabetes, hypertension, chf, copd, ckd)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (new_id, new_id, body.diabetes, body.hypertension, body.chf, body.copd, body.ckd)
        )

        # 4. Insert outcome
        cur.execute(
            """INSERT INTO outcomes (outcome_id, admission_id, mortality_outcome, mortality_probability)
               VALUES (?, ?, ?, ?)""",
            (new_id, new_id, body.mortality_outcome, 0.0)
        )

        conn.commit()

    # Predict using the newly inserted row
    result = predict_patient(patient_id=new_id)

    # Update probability in database
    if "risk_score" in result:
        with get_db() as conn:
            conn.execute(
                "UPDATE outcomes SET mortality_probability = ? WHERE admission_id = ?",
                (result["risk_score"], new_id)
            )
            conn.commit()

        # Update cache
        scores = _load_scores()
        scores[new_id] = result["risk_score"]

        # Update patient_scores.json
        scores_path = os.path.join(MODELS_DIR, "patient_scores.json")
        if os.path.exists(scores_path):
            try:
                with open(scores_path, "r") as f:
                    scores_list = json.load(f)
                scores_list.append({"patient_id": new_id, "risk_score": result["risk_score"]})
                with open(scores_path, "w") as f:
                    json.dump(scores_list, f, indent=2)
            except Exception:
                pass

    return result


@router.get("/{patient_id}")
def get_patient(patient_id: int):
    """Full patient detail with SHAP explanation."""
    import sys
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
    from ml.predict import predict_patient

    result = predict_patient(patient_id=patient_id)
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result
