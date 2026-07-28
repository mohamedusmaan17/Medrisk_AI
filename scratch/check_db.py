import sqlite3
import os

db_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "database", "medrisk.db"))
print("File Path:", db_path)
print("File Size:", f"{os.path.getsize(db_path) / 1024 / 1024:.2f} MB")

conn = sqlite3.connect(db_path)
cur = conn.cursor()

print("\n--- TABLES & ROW COUNTS ---")
tables = cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall()
for (t,) in tables:
    cnt = cur.execute(f"SELECT COUNT(1) FROM {t}").fetchone()[0]
    print(f"  {t:<20} : {cnt:,} rows")

print("\n--- ANALYTICAL VIEWS & ROW COUNTS ---")
views = cur.execute("SELECT name FROM sqlite_master WHERE type='view' ORDER BY name").fetchall()
for (v,) in views:
    cnt = cur.execute(f"SELECT COUNT(1) FROM {v}").fetchone()[0]
    print(f"  {v:<30} : {cnt:,} rows")
