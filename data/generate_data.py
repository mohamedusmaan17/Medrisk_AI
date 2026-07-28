"""
MedRisk AI — Synthetic Hospital Patient Data Generator
Generates 5,200 medically realistic patient records with calibrated mortality risk.
All data is entirely synthetic and does not represent real patients.
"""
import random
import math
import json
import os

random.seed(42)

# ── Configuration ────────────────────────────────────────────────
N_PATIENTS = 5200
OUTPUT_PATH = os.path.join(os.path.dirname(__file__), "..", "database", "seed_data.json")

ADMISSION_TYPES = ["Emergency", "Urgent", "Elective", "Other"]
ADMISSION_WEIGHTS = [0.35, 0.25, 0.30, 0.10]

GENDERS = ["M", "F"]

# ── Helper: clamp ────────────────────────────────────────────────
def clamp(value, lo, hi):
    return max(lo, min(hi, value))

def weighted_bool(p):
    return 1 if random.random() < p else 0

# ── Age distribution: bimodal (young adults + elderly) ───────────
def sample_age():
    if random.random() < 0.15:
        return int(random.gauss(35, 8))   # younger cohort
    else:
        return int(random.gauss(68, 14))  # elderly cohort

# ── BMI: slightly right-skewed, realistic hospital population ─────
def sample_bmi():
    bmi = random.gauss(28.5, 6.2)
    return round(clamp(bmi, 14.0, 60.0), 1)

# ── Heart rate: elevated in sick patients ─────────────────────────
def sample_heart_rate(icu_flag, comorbidity_count):
    base = 78 + (icu_flag * 18) + (comorbidity_count * 4)
    hr = random.gauss(base, 14)
    return int(clamp(hr, 38, 180))

# ── Length of stay (days) ─────────────────────────────────────────
def sample_los(admission_type, icu_flag):
    base = {"Emergency": 6, "Urgent": 4, "Elective": 2, "Other": 3}[admission_type]
    if icu_flag:
        base += 5
    los = random.expovariate(1.0 / base)
    return max(1, int(los))

# ── Comorbidity prevalence (age-adjusted) ─────────────────────────
def sample_comorbidities(age):
    age_factor = (age - 40) / 40.0  # negative for young, positive for old
    diabetes    = weighted_bool(clamp(0.12 + 0.18 * age_factor, 0.03, 0.45))
    hypertension= weighted_bool(clamp(0.20 + 0.30 * age_factor, 0.05, 0.70))
    chf         = weighted_bool(clamp(0.03 + 0.10 * age_factor, 0.01, 0.22))
    copd        = weighted_bool(clamp(0.04 + 0.10 * age_factor, 0.01, 0.20))
    ckd         = weighted_bool(clamp(0.05 + 0.12 * age_factor, 0.01, 0.25))
    return diabetes, hypertension, chf, copd, ckd

# ── ICU admission probability ─────────────────────────────────────
def icu_probability(age, admission_type, comorbidity_count):
    base = {"Emergency": 0.35, "Urgent": 0.20, "Elective": 0.05, "Other": 0.10}[admission_type]
    age_adj = (age - 50) * 0.003
    comorbidity_adj = comorbidity_count * 0.05
    return clamp(base + age_adj + comorbidity_adj, 0.02, 0.90)

# ── Mortality: logistic model with realistic coefficients ─────────
def mortality_probability(age, bmi, heart_rate, admission_type,
                          icu_flag, diabetes, hypertension, chf, copd, ckd):
    """
    Calibrated logistic model — base mortality ~10-12%.
    Coefficients chosen to produce realistic risk gradients.
    """
    logit = -4.5                                  # intercept (baseline ~10%)
    logit += (age - 60) * 0.045                   # age
    logit += (bmi - 28) * (-0.012)                # BMI (slight inverse)
    logit += (heart_rate - 80) * 0.020            # tachycardia risk
    logit += {"Emergency": 1.1, "Urgent": 0.5,
              "Elective": -0.5, "Other": 0.1}[admission_type]
    logit += icu_flag * 1.6                        # ICU is strong predictor
    logit += diabetes * 0.55
    logit += hypertension * 0.30
    logit += chf * 1.20                            # CHF is high risk
    logit += copd * 0.80
    logit += ckd * 0.70
    # interaction: ICU + CHF especially dangerous
    logit += icu_flag * chf * 0.40
    prob = 1.0 / (1.0 + math.exp(-logit))
    return clamp(prob, 0.01, 0.97)

# ── Main generation loop ──────────────────────────────────────────
def generate():
    patients = []
    admissions = []
    comorbidities = []
    outcomes = []

    for i in range(1, N_PATIENTS + 1):
        pid = i

        # Patient demographics
        age = clamp(sample_age(), 18, 95)
        gender = random.choice(GENDERS)
        bmi = sample_bmi()

        # Admission
        adm_type = random.choices(ADMISSION_TYPES, weights=ADMISSION_WEIGHTS, k=1)[0]
        d, h, chf_v, copd_v, ckd_v = sample_comorbidities(age)
        comorbidity_count = d + h + chf_v + copd_v + ckd_v

        icu_p = icu_probability(age, adm_type, comorbidity_count)
        icu_flag = weighted_bool(icu_p)
        hr = sample_heart_rate(icu_flag, comorbidity_count)
        los = sample_los(adm_type, icu_flag)

        # Mortality
        mort_p = mortality_probability(age, bmi, hr, adm_type,
                                       icu_flag, d, h, chf_v, copd_v, ckd_v)
        mortality = weighted_bool(mort_p)

        patients.append({
            "patient_id": pid,
            "age": age,
            "gender": gender,
            "bmi": bmi
        })

        admissions.append({
            "admission_id": pid,          # 1-to-1 in this dataset
            "patient_id": pid,
            "admission_type": adm_type,
            "heart_rate": hr,
            "length_of_stay": los,
            "icu_flag": icu_flag
        })

        comorbidities.append({
            "comorbidity_id": pid,
            "patient_id": pid,
            "diabetes": d,
            "hypertension": h,
            "chf": chf_v,
            "copd": copd_v,
            "ckd": ckd_v
        })

        outcomes.append({
            "outcome_id": pid,
            "admission_id": pid,
            "mortality_outcome": mortality,
            "mortality_probability": round(mort_p, 4)   # store true prob for validation
        })

    data = {
        "patients": patients,
        "admissions": admissions,
        "comorbidities": comorbidities,
        "outcomes": outcomes
    }

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w") as f:
        json.dump(data, f, indent=2)

    # Quick summary
    total = len(outcomes)
    deaths = sum(o["mortality_outcome"] for o in outcomes)
    icu_count = sum(a["icu_flag"] for a in admissions)
    print(f"Generated {total} patient records")
    print(f"  Mortality rate:  {deaths/total*100:.1f}%  ({deaths} deaths)")
    print(f"  ICU admissions:  {icu_count/total*100:.1f}%  ({icu_count} patients)")
    print(f"  Output: {os.path.abspath(OUTPUT_PATH)}")

if __name__ == "__main__":
    generate()
