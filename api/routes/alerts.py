"""MedRisk AI — Alerts Route"""
import os
import sys
from fastapi import APIRouter, Query

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from ml.alerts import run_alerts

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


@router.get("")
def get_alerts(
    threshold: float = Query(0.70, ge=0.0, le=1.0,
                              description="Risk score threshold (0–1)"),
    include_shap: bool = Query(False, description="Attach SHAP factors (slower)"),
    limit: int = Query(100, ge=1, le=500)
):
    """Return all patients whose predicted risk exceeds the threshold."""
    result = run_alerts(threshold=threshold, include_shap=include_shap, max_patients=limit)
    return result
