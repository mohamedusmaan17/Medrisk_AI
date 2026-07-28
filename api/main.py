"""
MedRisk AI — FastAPI Application Entry Point
"""
import os
import sys

# Make project root importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import stats, patients, nlq, alerts

app = FastAPI(
    title="MedRisk AI",
    description="Predictive Hospital Mortality Intelligence Platform API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Allow React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stats.router)
app.include_router(patients.router)
app.include_router(nlq.router)
app.include_router(alerts.router)


@app.get("/")
def root():
    return {
        "service": "MedRisk AI API",
        "version": "1.0.0",
        "docs": "/docs",
        "endpoints": [
            "/api/stats/summary",
            "/api/stats/by-age-group",
            "/api/stats/by-admission-type",
            "/api/stats/by-comorbidity",
            "/api/stats/icu-analysis",
            "/api/patients",
            "/api/patients/{patient_id}",
            "/api/nlq",
            "/api/alerts"
        ]
    }


@app.get("/api/health")
def health():
    db_path = os.path.join(os.path.dirname(__file__), "..", "database", "medrisk.db")
    model_path = os.path.join(os.path.dirname(__file__), "..", "ml", "models", "feature_columns.json")
    return {
        "status": "ok",
        "database": "connected" if os.path.exists(db_path) else "missing — run database/seed.py",
        "model": "loaded" if os.path.exists(model_path) else "missing — run ml/train.py"
    }


if __name__ == "__main__":
    import uvicorn
    print("Starting MedRisk AI API backend on http://127.0.0.1:8000 ...")
    uvicorn.run("api.main:app", host="127.0.0.1", port=8000, reload=True)
