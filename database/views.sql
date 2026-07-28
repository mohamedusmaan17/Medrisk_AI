-- ============================================================
-- MedRisk AI — Analytical SQL Layer
-- Views, CTEs, and window functions for mortality intelligence
-- ============================================================

-- ── VIEW 1: Full Feature Set (ML feature source) ─────────────────
-- Flat denormalized view joining all 4 tables.
-- This is the feature source for the ML pipeline.
DROP VIEW IF EXISTS v_feature_set;
CREATE VIEW v_feature_set AS
SELECT
    p.patient_id,
    p.age,
    p.gender,
    p.bmi,
    a.admission_id,
    a.admission_type,
    a.heart_rate,
    a.length_of_stay,
    a.icu_flag,
    c.diabetes,
    c.hypertension,
    c.chf,
    c.copd,
    c.ckd,
    (c.diabetes + c.hypertension + c.chf + c.copd + c.ckd) AS comorbidity_count,
    o.mortality_outcome,
    o.mortality_probability AS true_risk
FROM patients p
JOIN admissions   a ON a.patient_id    = p.patient_id
JOIN comorbidities c ON c.patient_id   = p.patient_id
JOIN outcomes      o ON o.admission_id = a.admission_id;


-- ── VIEW 2: Mortality Rate by Age Group ──────────────────────────
-- CTE buckets age into clinical decade groups, computes mortality rate.
DROP VIEW IF EXISTS v_mortality_by_age_group;
CREATE VIEW v_mortality_by_age_group AS
WITH age_groups AS (
    SELECT
        patient_id,
        mortality_outcome,
        CASE
            WHEN age < 30           THEN 'Under 30'
            WHEN age BETWEEN 30 AND 39 THEN '30-40'
            WHEN age BETWEEN 40 AND 49 THEN '40-50'
            WHEN age BETWEEN 50 AND 59 THEN '50-60'
            WHEN age BETWEEN 60 AND 69 THEN '60-70'
            WHEN age BETWEEN 70 AND 79 THEN '70-80'
            ELSE '80+'
        END AS age_group,
        CASE
            WHEN age < 30           THEN 1
            WHEN age BETWEEN 30 AND 39 THEN 2
            WHEN age BETWEEN 40 AND 49 THEN 3
            WHEN age BETWEEN 50 AND 59 THEN 4
            WHEN age BETWEEN 60 AND 69 THEN 5
            WHEN age BETWEEN 70 AND 79 THEN 6
            ELSE 7
        END AS sort_order
    FROM v_feature_set
)
SELECT
    age_group,
    sort_order,
    COUNT(*)                                       AS total_patients,
    SUM(mortality_outcome)                         AS deaths,
    ROUND(AVG(mortality_outcome) * 100, 2)         AS mortality_rate_pct,
    ROUND(AVG(CASE WHEN mortality_outcome = 1
              THEN 1.0 ELSE 0.0 END) * 100, 2)    AS confirmed_mortality_rate_pct
FROM age_groups
GROUP BY age_group, sort_order
ORDER BY sort_order;


-- ── VIEW 3: Mortality Rate by Admission Type ─────────────────────
DROP VIEW IF EXISTS v_mortality_by_admission_type;
CREATE VIEW v_mortality_by_admission_type AS
SELECT
    admission_type,
    COUNT(*)                                AS total_patients,
    SUM(mortality_outcome)                  AS deaths,
    ROUND(AVG(mortality_outcome) * 100, 2)  AS mortality_rate_pct,
    ROUND(AVG(icu_flag) * 100, 2)           AS icu_rate_pct,
    ROUND(AVG(length_of_stay), 1)           AS avg_los_days
FROM v_feature_set
GROUP BY admission_type
ORDER BY mortality_rate_pct DESC;


-- ── VIEW 4: Mortality Rate by Comorbidity ─────────────────────────
-- Unpivots comorbidity flags to produce per-condition mortality rates.
DROP VIEW IF EXISTS v_mortality_by_comorbidity;
CREATE VIEW v_mortality_by_comorbidity AS
WITH unpivoted AS (
    SELECT 'Diabetes'     AS condition, mortality_outcome FROM v_feature_set WHERE diabetes = 1
    UNION ALL
    SELECT 'Hypertension' AS condition, mortality_outcome FROM v_feature_set WHERE hypertension = 1
    UNION ALL
    SELECT 'CHF'          AS condition, mortality_outcome FROM v_feature_set WHERE chf = 1
    UNION ALL
    SELECT 'COPD'         AS condition, mortality_outcome FROM v_feature_set WHERE copd = 1
    UNION ALL
    SELECT 'CKD'          AS condition, mortality_outcome FROM v_feature_set WHERE ckd = 1
),
all_patients AS (
    SELECT 'No Comorbidity' AS condition, mortality_outcome
    FROM v_feature_set
    WHERE comorbidity_count = 0
)
SELECT
    condition,
    COUNT(*)                                AS patient_count,
    SUM(mortality_outcome)                  AS deaths,
    ROUND(AVG(mortality_outcome) * 100, 2)  AS mortality_rate_pct
FROM (SELECT * FROM unpivoted UNION ALL SELECT * FROM all_patients)
GROUP BY condition
ORDER BY mortality_rate_pct DESC;


-- ── VIEW 5: Summary Stats (dashboard KPIs) ────────────────────────
DROP VIEW IF EXISTS v_summary_stats;
CREATE VIEW v_summary_stats AS
SELECT
    COUNT(*)                                         AS total_patients,
    SUM(mortality_outcome)                           AS total_deaths,
    ROUND(AVG(mortality_outcome) * 100, 2)           AS overall_mortality_rate_pct,
    SUM(icu_flag)                                    AS total_icu_admissions,
    ROUND(AVG(icu_flag) * 100, 2)                    AS icu_rate_pct,
    ROUND(AVG(age), 1)                               AS avg_age,
    ROUND(AVG(bmi), 1)                               AS avg_bmi,
    ROUND(AVG(heart_rate), 1)                        AS avg_heart_rate,
    ROUND(AVG(length_of_stay), 1)                    AS avg_los_days,
    ROUND(AVG(comorbidity_count), 2)                 AS avg_comorbidities
FROM v_feature_set;


-- ── VIEW 6: Cohort Risk Rankings (window functions) ───────────────
-- Ranks patients by true risk within age-group + admission-type cohorts.
-- Demonstrates SQL window function competency.
DROP VIEW IF EXISTS v_cohort_risk_rankings;
CREATE VIEW v_cohort_risk_rankings AS
WITH cohort_base AS (
    SELECT
        patient_id,
        age,
        gender,
        bmi,
        admission_type,
        icu_flag,
        comorbidity_count,
        mortality_outcome,
        true_risk,
        CASE
            WHEN age < 40            THEN 'Young (<40)'
            WHEN age BETWEEN 40 AND 59 THEN 'Middle-Aged (40-60)'
            WHEN age BETWEEN 60 AND 74 THEN 'Senior (60-75)'
            ELSE 'Elderly (75+)'
        END AS cohort_age_band
    FROM v_feature_set
)
SELECT
    patient_id,
    cohort_age_band,
    admission_type,
    icu_flag,
    comorbidity_count,
    mortality_outcome,
    ROUND(true_risk, 4)                                                  AS true_risk,
    RANK()       OVER (PARTITION BY cohort_age_band, admission_type
                       ORDER BY true_risk DESC)                          AS risk_rank_in_cohort,
    COUNT(*)     OVER (PARTITION BY cohort_age_band, admission_type)     AS cohort_size,
    NTILE(10)    OVER (PARTITION BY cohort_age_band ORDER BY true_risk DESC) AS risk_decile,
    ROUND(AVG(true_risk) OVER (PARTITION BY cohort_age_band), 4)         AS cohort_avg_risk,
    ROUND(true_risk -
          AVG(true_risk) OVER (PARTITION BY cohort_age_band), 4)         AS risk_vs_cohort_avg
FROM cohort_base
ORDER BY cohort_age_band, risk_rank_in_cohort;


-- ── VIEW 7: ICU Mortality Deep-Dive ──────────────────────────────
DROP VIEW IF EXISTS v_icu_mortality_analysis;
CREATE VIEW v_icu_mortality_analysis AS
SELECT
    icu_flag,
    CASE icu_flag WHEN 1 THEN 'ICU' ELSE 'Non-ICU' END AS icu_label,
    admission_type,
    COUNT(*)                                AS total_patients,
    SUM(mortality_outcome)                  AS deaths,
    ROUND(AVG(mortality_outcome) * 100, 2)  AS mortality_rate_pct,
    ROUND(AVG(age), 1)                      AS avg_age,
    ROUND(AVG(length_of_stay), 1)           AS avg_los_days,
    ROUND(AVG(comorbidity_count), 2)        AS avg_comorbidities
FROM v_feature_set
GROUP BY icu_flag, admission_type
ORDER BY icu_flag DESC, mortality_rate_pct DESC;
