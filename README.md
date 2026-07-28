# MedRisk AI — Predictive Hospital Mortality Intelligence Platform

**MedRisk AI** is an end-to-end hospital mortality intelligence platform that combines a normalized relational database, an ML prediction pipeline, a SHAP explainability engine, a natural language SQL query interface, and an interactive dark-themed clinical dashboard.

---

## 🏛️ Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        SQLite Database                          │
│  ┌──────────┐  ┌───────────┐  ┌──────────────┐  ┌──────────┐  │
│  │ patients │  │admissions │  │comorbidities │  │ outcomes │  │
│  └────┬─────┘  └─────┬─────┘  ──────┬───────┘  ────┬─────┘  │
│       └──────────────┴────────────────┴───────────────┘        │
│                              │                                  │
│                    ┌─────────▼──────────┐                      │
│                    │   SQL Views / CTEs │                      │
│                    │  v_feature_set,    │                      │
│                    │  cohort_rankings   │                      │
│                    └─────────┬──────────┘                      │
└──────────────────────────────┼──────────────────────────────────┘
                               │
              ┌────────────────▼─────────────────┐
              │        Python ML Pipeline         │
              │  ┌──────────────────────────────┐ │
              │  │  Feature Extraction (SQL→DF) │ │
              │  │  Logistic Regression + XGB   │ │
              │  │  SHAP Explainability         │ │
              │  │  Threshold Alert Engine      │ │
              │  └──────────────────────────────┘ │
              └────────────────┬─────────────────┘
                               │
              ┌────────────────▼─────────────────┐
              │         FastAPI Backend           │
              │  /api/stats   /api/patients       │
              │  /api/patient/{id}  /api/nlq      │
              │  /api/alerts  /api/predict        │
              └────────────────┬─────────────────┘
                               │
              ┌────────────────▼─────────────────┐
              │     React + Vite Dashboard        │
              │  Overview │ Patient Table │ NLQ   │
              │  Patient Detail w/ SHAP           │
              │  Alerts Panel                     │
              └──────────────────────────────────┘
```

---

## 🚀 Key Features

1. **Normalized Relational SQL Backbone (SQLite)**
   - 4 normalized tables (`patients`, `admissions`, `comorbidities`, `outcomes`) with foreign key constraints.
   - 7 analytical SQL views including CTEs for age/admission/comorbidity mortality rates, window function rankings (`RANK() OVER (PARTITION BY cohort)`), and `v_feature_set` serving as the ML feature source.

2. **Interactive Upcoming Patient Admission & Real-Time Calculation**
   - Interactive UI Form on Dashboard (**"➕ Admit New Patient"**).
   - Enter incoming patient demographics, vitals, and comorbidities in real time.
   - Instantly calculates predicted mortality risk score (e.g. **99.0% CRITICAL**), attaches SHAP feature attribution waterfall, and persists records directly into SQLite database (`patients`, `admissions`, `comorbidities`, `outcomes`).

2. **ML Mortality Prediction Pipeline**
   - Direct feature extraction from `v_feature_set` SQL view.
   - Dual-model architecture: Calibrated **Logistic Regression** (baseline interpretability) and **XGBoost** classifier.
   - **Performance Metrics**:
     - Logistic Regression: **AUC-ROC = 0.8798**, Brier Score = 0.0771
     - XGBoost Classifier: **AUC-ROC = 0.8513**, Brier Score = 0.1132
   - **SHAP Explainability**: Per-patient feature attribution with direction and magnitude (e.g. ICU admission, Age 79, CKD).

3. **Natural Language to SQL Engine (NLQ)**
   - Rule-based slot filling and intent parser translating plain-English questions into parameterized `SELECT` queries.
   - Safety constrained: Only read-only `SELECT` against allowed tables/views — immune to SQL injection and DDL/DML mutation.

4. **Real-time Alerting Engine**
   - Configurable risk threshold engine flagging high-risk patients (Default: $\ge 70\%$ risk) into **HIGH** ($70-84\%$) and **CRITICAL** ($\ge 85\%$) levels, complete with top SHAP risk factor summaries.

5. **Clinical Web Dashboard (React + Vite)**
   - Custom dark healthcare design system (Deep Navy, Electric Teal `#00d4aa`, Amber, Critical Red).
   - Interactive Recharts visual analytics (Mortality by age group, admission type, comorbidity, ICU vs Non-ICU).
   - Searchable, filterable patient risk table with color-coded risk score badges.
   - Patient detail view featuring SHAP waterfall bar chart.

---

## 📊 Key Predictive Insights

1. **Age Gradient**: Mortality rate escalates sharply with decade:
   - Under 30: **1.78%**
   - 60–69: **11.80%**
   - 80+: **29.47%**
2. **ICU Impact**: ICU admission acts as the single strongest risk multiplier (average mortality **22.54%** for Emergency vs **4.72%** for Elective).
3. **Comorbidity Compounding**: Presence of **CHF** (Congestive Heart Failure) and **CKD** (Chronic Kidney Disease) combined with ICU status creates an exponential risk curve, driving individual risk scores above $85\%$.

---

## 🛠️ Quick Start & Running the Platform

### One-Click Start (Windows)
Double-click `start.bat` or run:
```cmd
start.bat
```
This automatically launches the **FastAPI Backend** (`http://127.0.0.1:8000`) and the **React Dashboard** (`http://localhost:5173`) in separate windows!

---

### Manual Step-by-Step

1. **Database Initialization** (already generated):
   ```cmd
   py database/seed.py
   ```

2. **Train ML Models** (already trained & saved):
   ```cmd
   py ml/train.py
   ```

3. **Start Backend API**:
   ```cmd
   py api/main.py
   ```
   *Swagger Docs: `http://127.0.0.1:8000/docs`*

4. **Start Frontend Dashboard**:
   ```cmd
   cd dashboard
   npm run dev
   ```
   *Dashboard UI: `http://localhost:5173`*

---

## 🔒 Security & Data Privacy Notice
All patient data in this repository is 100% synthetically generated via calibrated probability distributions (`data/generate_data.py`). No real-world Patient Health Information (PHI) or HIPAA-regulated data is used or stored.
