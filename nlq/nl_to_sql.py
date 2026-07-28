"""
MedRisk AI — Natural Language to SQL Engine
Pattern-based slot-filling that translates plain-English queries into
safe, parameterized SELECT statements against the known schema.
All output is read-only SELECT — no DDL or DML possible.
"""
import re
import sqlite3
import os
from typing import Optional

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "database", "medrisk.db")

# ── Safe allowed tables / views ───────────────────────────────────
ALLOWED_SOURCES = {
    "v_feature_set", "v_mortality_by_age_group",
    "v_mortality_by_admission_type", "v_mortality_by_comorbidity",
    "v_summary_stats", "v_cohort_risk_rankings", "v_icu_mortality_analysis",
    "patients", "admissions", "comorbidities", "outcomes"
}

# ── Slot extraction patterns ──────────────────────────────────────

# Age patterns
AGE_OVER  = re.compile(r"(?:over|older than|above|greater than|>)\s*(\d+)", re.I)
AGE_UNDER = re.compile(r"(?:under|younger than|below|less than|<)\s*(\d+)", re.I)
AGE_BETWEEN = re.compile(r"(?:between|aged?)\s*(\d+)\s*(?:and|to|-)\s*(\d+)", re.I)

# Admission type
ADMISSION_TYPE = re.compile(
    r"\b(emergency|urgent|elective|other)\b(?:\s*admission)?", re.I
)

# Comorbidities
COMORBIDITIES = {
    "diabetes":     re.compile(r"\bdiabet(?:es|ic)\b", re.I),
    "hypertension": re.compile(r"\bhypertension\b|\bhigh blood pressure\b", re.I),
    "chf":          re.compile(r"\b(?:chf|congestive heart failure|heart failure)\b", re.I),
    "copd":         re.compile(r"\b(?:copd|chronic obstructive|lung disease)\b", re.I),
    "ckd":          re.compile(r"\b(?:ckd|chronic kidney disease|kidney disease|renal)\b", re.I),
}

# ICU
ICU_FLAG = re.compile(r"\bicu\b|\bintensive care\b", re.I)
NON_ICU  = re.compile(r"\bnon[- ]?icu\b|\bnot in icu\b", re.I)

# Gender
GENDER = re.compile(r"\b(male|female|men|women|m|f)\b", re.I)

# Risk score
HIGH_RISK   = re.compile(r"\bhigh[- ]?risk\b|\bdangerous\b", re.I)
RISK_ABOVE  = re.compile(r"risk\s*(?:score\s*)?(?:above|over|>)\s*(0\.\d+|\d+%?)", re.I)

# Mortality / survived
DIED       = re.compile(r"\b(?:died|death|fatal|mortality outcome 1|did not survive)\b", re.I)
SURVIVED   = re.compile(r"\b(?:survived|alive|survived|not died|mortality outcome 0)\b", re.I)

# Aggregate intents
AGG_MORTALITY_RATE = re.compile(
    r"mortality\s+rate|death\s+rate|how\s+many\s+(?:died|deaths)", re.I
)
BY_AGE_GROUP       = re.compile(r"by\s+age\s+group|per\s+age\s+group|age\s+breakdown", re.I)
BY_ADMISSION_TYPE  = re.compile(r"by\s+admission|per\s+admission|admission\s+breakdown", re.I)
BY_COMORBIDITY     = re.compile(r"by\s+comorbidity|per\s+condition|comorbidity\s+breakdown", re.I)
SUMMARY_STATS      = re.compile(r"summary|overview|stats|statistics|overall", re.I)
COHORT_RANKING     = re.compile(r"rank|ranking|risk\s+rank|top\s+risk", re.I)
ICU_ANALYSIS       = re.compile(r"icu\s+analysis|icu\s+breakdown|icu\s+vs", re.I)


def _normalize_gender(raw: str) -> str:
    return "M" if raw.lower() in ("male", "men", "m") else "F"

def _normalize_admission(raw: str) -> str:
    return raw.capitalize()


def parse_query(question: str) -> dict:
    """
    Parse a natural-language question and return:
      - sql: the generated SQL string
      - params: bind parameters
      - source_view: which view/table was queried
      - intent: description of what was matched
      - columns: column names hint (may be None)
    """
    q = question.strip()

    # ── Aggregate / view-redirect patterns ────────────────────────

    if SUMMARY_STATS.search(q) and not AGG_MORTALITY_RATE.search(q):
        return {
            "sql": "SELECT * FROM v_summary_stats",
            "params": [],
            "source_view": "v_summary_stats",
            "intent": "Overall summary statistics",
            "columns": None
        }

    if ICU_ANALYSIS.search(q):
        return {
            "sql": "SELECT * FROM v_icu_mortality_analysis ORDER BY mortality_rate_pct DESC",
            "params": [],
            "source_view": "v_icu_mortality_analysis",
            "intent": "ICU vs Non-ICU mortality analysis",
            "columns": None
        }

    if COHORT_RANKING.search(q):
        limit_match = re.search(r"top\s+(\d+)", q, re.I)
        limit = int(limit_match.group(1)) if limit_match else 20
        return {
            "sql": ("SELECT patient_id, cohort_age_band, admission_type, icu_flag, "
                    "comorbidity_count, true_risk, risk_rank_in_cohort, risk_decile "
                    "FROM v_cohort_risk_rankings "
                    "ORDER BY true_risk DESC LIMIT ?"),
            "params": [limit],
            "source_view": "v_cohort_risk_rankings",
            "intent": f"Top {limit} patients by risk ranking",
            "columns": None
        }

    if BY_AGE_GROUP.search(q) or (AGG_MORTALITY_RATE.search(q) and re.search(r"age", q, re.I)):
        return {
            "sql": ("SELECT age_group, total_patients, deaths, mortality_rate_pct "
                    "FROM v_mortality_by_age_group ORDER BY sort_order"),
            "params": [],
            "source_view": "v_mortality_by_age_group",
            "intent": "Mortality rate by age group",
            "columns": None
        }

    if BY_ADMISSION_TYPE.search(q) or (AGG_MORTALITY_RATE.search(q) and re.search(r"admission", q, re.I)):
        return {
            "sql": ("SELECT admission_type, total_patients, deaths, mortality_rate_pct, icu_rate_pct, avg_los_days "
                    "FROM v_mortality_by_admission_type"),
            "params": [],
            "source_view": "v_mortality_by_admission_type",
            "intent": "Mortality rate by admission type",
            "columns": None
        }

    if BY_COMORBIDITY.search(q) or (AGG_MORTALITY_RATE.search(q) and re.search(r"comorbid|condition|disease", q, re.I)):
        return {
            "sql": ("SELECT condition, patient_count, deaths, mortality_rate_pct "
                    "FROM v_mortality_by_comorbidity ORDER BY mortality_rate_pct DESC"),
            "params": [],
            "source_view": "v_mortality_by_comorbidity",
            "intent": "Mortality rate by comorbidity",
            "columns": None
        }

    # ── Patient-level filtered query ──────────────────────────────
    conditions = []
    params = []
    intent_parts = []

    # Age filters
    if m := AGE_BETWEEN.search(q):
        lo, hi = int(m.group(1)), int(m.group(2))
        conditions.append("age BETWEEN ? AND ?")
        params.extend([lo, hi])
        intent_parts.append(f"age {lo}-{hi}")
    elif m := AGE_OVER.search(q):
        conditions.append("age > ?")
        params.append(int(m.group(1)))
        intent_parts.append(f"age > {m.group(1)}")
    elif m := AGE_UNDER.search(q):
        conditions.append("age < ?")
        params.append(int(m.group(1)))
        intent_parts.append(f"age < {m.group(1)}")

    # Admission type
    if m := ADMISSION_TYPE.search(q):
        adm = _normalize_admission(m.group(1))
        conditions.append("admission_type = ?")
        params.append(adm)
        intent_parts.append(f"{adm} admission")

    # Comorbidities
    for field, pattern in COMORBIDITIES.items():
        if pattern.search(q):
            conditions.append(f"{field} = 1")
            intent_parts.append(field.upper() if field == "chf" or field == "copd" or field == "ckd"
                                 else field.capitalize())

    # ICU
    if NON_ICU.search(q):
        conditions.append("icu_flag = 0")
        intent_parts.append("Non-ICU")
    elif ICU_FLAG.search(q):
        conditions.append("icu_flag = 1")
        intent_parts.append("ICU")

    # Gender
    if m := GENDER.search(q):
        g = _normalize_gender(m.group(1))
        conditions.append("gender = ?")
        params.append(g)
        intent_parts.append("Male" if g == "M" else "Female")

    # Mortality outcome
    if DIED.search(q):
        conditions.append("mortality_outcome = 1")
        intent_parts.append("deceased")
    elif SURVIVED.search(q):
        conditions.append("mortality_outcome = 0")
        intent_parts.append("survived")

    # Risk score
    if HIGH_RISK.search(q):
        conditions.append("true_risk >= ?")
        params.append(0.70)
        intent_parts.append("high risk (>=70%)")
    elif m := RISK_ABOVE.search(q):
        raw = m.group(1).replace("%", "")
        threshold = float(raw) / 100 if float(raw) > 1 else float(raw)
        conditions.append("true_risk >= ?")
        params.append(threshold)
        intent_parts.append(f"risk >= {threshold:.0%}")

    # Limit
    limit_match = re.search(r"(?:top|first|limit)\s+(\d+)", q, re.I)
    limit = int(limit_match.group(1)) if limit_match else 50

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    sql = (
        f"SELECT patient_id, age, gender, bmi, admission_type, heart_rate, "
        f"length_of_stay, icu_flag, diabetes, hypertension, chf, copd, ckd, "
        f"comorbidity_count, true_risk, mortality_outcome "
        f"FROM v_feature_set {where_clause} "
        f"ORDER BY true_risk DESC LIMIT ?"
    )
    params.append(limit)

    intent = (
        "Patients: " + ", ".join(intent_parts) if intent_parts
        else "All patients (no filters applied)"
    )

    return {
        "sql": sql,
        "params": params,
        "source_view": "v_feature_set",
        "intent": intent,
        "columns": None
    }


def execute_query(question: str) -> dict:
    """
    Full pipeline: parse natural language → generate SQL → execute → return results.
    """
    parsed = parse_query(question)

    if "error" in parsed:
        return parsed

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    try:
        cur.execute(parsed["sql"], parsed["params"])
        rows = cur.fetchall()
        columns = [d[0] for d in cur.description]
        data = [dict(zip(columns, row)) for row in rows]
    except sqlite3.Error as e:
        conn.close()
        return {"error": f"SQL error: {str(e)}", "sql": parsed["sql"]}
    finally:
        conn.close()

    return {
        "question": question,
        "intent": parsed["intent"],
        "sql": parsed["sql"],
        "row_count": len(data),
        "columns": columns,
        "data": data
    }


# ── Self-test ─────────────────────────────────────────────────────
if __name__ == "__main__":
    test_queries = [
        "patients over 60 with diabetes admitted via emergency",
        "show ICU patients with high risk",
        "mortality rate by age group",
        "mortality by comorbidity",
        "female patients with CHF and COPD",
        "top 10 patients by risk ranking",
        "urgent admissions who survived",
        "overall summary stats",
        "patients between 40 and 55 with hypertension",
        "emergency patients with ckd under 70",
    ]
    for q in test_queries:
        result = execute_query(q)
        print(f"\nQ: {q}")
        print(f"   Intent: {result.get('intent')}")
        print(f"   Rows:   {result.get('row_count', 'err')}")
        print(f"   SQL:    {result.get('sql', '')[:100]}...")
