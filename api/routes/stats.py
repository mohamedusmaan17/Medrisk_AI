"""MedRisk AI — Stats Routes"""
from fastapi import APIRouter
from api.db import query_all, query_one

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("/summary")
def get_summary():
    """Overall KPI stats for dashboard header cards."""
    return query_one("SELECT * FROM v_summary_stats")


@router.get("/by-age-group")
def mortality_by_age_group():
    return query_all(
        "SELECT age_group, sort_order, total_patients, deaths, mortality_rate_pct "
        "FROM v_mortality_by_age_group ORDER BY sort_order"
    )


@router.get("/by-admission-type")
def mortality_by_admission_type():
    return query_all(
        "SELECT admission_type, total_patients, deaths, mortality_rate_pct, "
        "icu_rate_pct, avg_los_days FROM v_mortality_by_admission_type"
    )


@router.get("/by-comorbidity")
def mortality_by_comorbidity():
    return query_all(
        "SELECT condition, patient_count, deaths, mortality_rate_pct "
        "FROM v_mortality_by_comorbidity ORDER BY mortality_rate_pct DESC"
    )


@router.get("/icu-analysis")
def icu_analysis():
    return query_all("SELECT * FROM v_icu_mortality_analysis ORDER BY icu_flag DESC, mortality_rate_pct DESC")
