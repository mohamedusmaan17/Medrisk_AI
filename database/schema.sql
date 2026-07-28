-- ============================================================
-- MedRisk AI — Normalized Hospital Schema
-- 4 tables: patients, admissions, comorbidities, outcomes
-- ============================================================

PRAGMA foreign_keys = ON;

-- ── patients ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patients (
    patient_id   INTEGER PRIMARY KEY,
    age          INTEGER  NOT NULL CHECK (age BETWEEN 0 AND 120),
    gender       TEXT     NOT NULL CHECK (gender IN ('M', 'F')),
    bmi          REAL     NOT NULL CHECK (bmi BETWEEN 10.0 AND 80.0)
);

-- ── admissions ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admissions (
    admission_id    INTEGER PRIMARY KEY,
    patient_id      INTEGER  NOT NULL REFERENCES patients(patient_id),
    admission_type  TEXT     NOT NULL CHECK (admission_type IN ('Emergency','Urgent','Elective','Other')),
    heart_rate      INTEGER  NOT NULL CHECK (heart_rate BETWEEN 20 AND 250),
    length_of_stay  INTEGER  NOT NULL CHECK (length_of_stay >= 1),
    icu_flag        INTEGER  NOT NULL CHECK (icu_flag IN (0, 1)),
    created_at      TEXT     DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_admissions_patient ON admissions(patient_id);
CREATE INDEX IF NOT EXISTS idx_admissions_type    ON admissions(admission_type);

-- ── comorbidities ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS comorbidities (
    comorbidity_id  INTEGER PRIMARY KEY,
    patient_id      INTEGER  NOT NULL REFERENCES patients(patient_id),
    diabetes        INTEGER  NOT NULL CHECK (diabetes IN (0, 1)),
    hypertension    INTEGER  NOT NULL CHECK (hypertension IN (0, 1)),
    chf             INTEGER  NOT NULL CHECK (chf IN (0, 1)),
    copd            INTEGER  NOT NULL CHECK (copd IN (0, 1)),
    ckd             INTEGER  NOT NULL CHECK (ckd IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_comorbidities_patient ON comorbidities(patient_id);

-- ── outcomes ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outcomes (
    outcome_id           INTEGER PRIMARY KEY,
    admission_id         INTEGER  NOT NULL REFERENCES admissions(admission_id),
    mortality_outcome    INTEGER  NOT NULL CHECK (mortality_outcome IN (0, 1)),
    mortality_probability REAL    -- true generative probability (for model calibration validation)
);

CREATE INDEX IF NOT EXISTS idx_outcomes_admission ON outcomes(admission_id);
