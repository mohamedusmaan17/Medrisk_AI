"""
MedRisk AI — Database Seeder
Runs schema.sql, views.sql, then loads the generated JSON data into SQLite.
"""
import json
import os
import sqlite3
import sys

DB_PATH   = os.path.join(os.path.dirname(__file__), "medrisk.db")
SEED_PATH = os.path.join(os.path.dirname(__file__), "seed_data.json")
SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "schema.sql")
VIEWS_PATH  = os.path.join(os.path.dirname(__file__), "views.sql")

def run():
    # ── Generate data if not yet done ────────────────────────────
    if not os.path.exists(SEED_PATH):
        print("Seed data not found — generating...")
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "data"))
        from generate_data import generate
        generate()

    print(f"Loading seed data from {SEED_PATH}")
    with open(SEED_PATH) as f:
        data = json.load(f)

    # ── Connect and build schema ──────────────────────────────────
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
        print("Removed existing database.")

    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    cur = conn.cursor()

    print("Applying schema.sql...")
    with open(SCHEMA_PATH) as f:
        conn.executescript(f.read())

    print("Applying views.sql...")
    with open(VIEWS_PATH) as f:
        conn.executescript(f.read())

    # ── Insert data ───────────────────────────────────────────────
    print("Inserting patients...")
    cur.executemany(
        "INSERT INTO patients (patient_id, age, gender, bmi) VALUES (:patient_id, :age, :gender, :bmi)",
        data["patients"]
    )

    print("Inserting admissions...")
    cur.executemany(
        """INSERT INTO admissions
           (admission_id, patient_id, admission_type, heart_rate, length_of_stay, icu_flag)
           VALUES (:admission_id, :patient_id, :admission_type, :heart_rate, :length_of_stay, :icu_flag)""",
        data["admissions"]
    )

    print("Inserting comorbidities...")
    cur.executemany(
        """INSERT INTO comorbidities
           (comorbidity_id, patient_id, diabetes, hypertension, chf, copd, ckd)
           VALUES (:comorbidity_id, :patient_id, :diabetes, :hypertension, :chf, :copd, :ckd)""",
        data["comorbidities"]
    )

    print("Inserting outcomes...")
    cur.executemany(
        """INSERT INTO outcomes
           (outcome_id, admission_id, mortality_outcome, mortality_probability)
           VALUES (:outcome_id, :admission_id, :mortality_outcome, :mortality_probability)""",
        data["outcomes"]
    )

    conn.commit()

    # ── Validation queries ────────────────────────────────────────
    print("\n--- Validation ---")
    row = cur.execute("SELECT * FROM v_summary_stats").fetchone()
    cols = [d[0] for d in cur.description]
    stats = dict(zip(cols, row))
    print(f"  Total patients:        {stats['total_patients']:,}")
    print(f"  Total deaths:          {stats['total_deaths']:,}")
    print(f"  Mortality rate:        {stats['overall_mortality_rate_pct']}%")
    print(f"  ICU admissions:        {stats['total_icu_admissions']:,} ({stats['icu_rate_pct']}%)")
    print(f"  Avg age:               {stats['avg_age']}")
    print(f"  Avg BMI:               {stats['avg_bmi']}")
    print(f"  Avg heart rate:        {stats['avg_heart_rate']} bpm")
    print(f"  Avg LOS:               {stats['avg_los_days']} days")

    print("\n--- Mortality by Age Group ---")
    rows = cur.execute("SELECT age_group, total_patients, mortality_rate_pct FROM v_mortality_by_age_group").fetchall()
    for r in rows:
        print(f"  {r[0]:<15} {r[1]:>5} patients  {r[2]:>5}% mortality")

    print("\n--- Mortality by Admission Type ---")
    rows = cur.execute("SELECT admission_type, total_patients, mortality_rate_pct FROM v_mortality_by_admission_type").fetchall()
    for r in rows:
        print(f"  {r[0]:<12} {r[1]:>5} patients  {r[2]:>5}% mortality")

    print(f"\n[OK] Database written to: {os.path.abspath(DB_PATH)}")
    conn.close()

if __name__ == "__main__":
    run()
