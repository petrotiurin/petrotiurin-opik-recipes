"""Regenerate data/kestrel_ridge_2025.csv (fictional station, deterministic)."""

import csv
import math
import random
from datetime import date, timedelta
from pathlib import Path

random.seed(7)
rows = []
for i in range(90):
    d = date(2025, 1, 1) + timedelta(days=i)
    if d == date(2025, 2, 14):  # planted anomaly: a missing day (no row at all)
        continue
    temp = -6 + 0.12 * i + 4 * math.sin(i / 3.1) + random.gauss(0, 1.2)
    hum = min(100, max(20, 70 + random.gauss(0, 9)))
    wind = max(0.0, 18 + 9 * math.sin(i / 5) + random.gauss(0, 4))
    pres = 1008 + 6 * math.sin(i / 7) + random.gauss(0, 1.5)
    rain = max(0.0, random.gauss(1.2, 2.5))
    if date(2025, 3, 3) <= d <= date(2025, 3, 9):  # planted: stuck wind sensor
        wind = 12.4
    if d == date(2025, 1, 22):  # planted: -999 sentinel from a failed read
        pres = -999
    rows.append([d.isoformat(), round(temp, 1), round(hum, 1), round(wind, 1),
                 round(pres, 1), round(rain, 1)])

out = Path(__file__).parent / "kestrel_ridge_2025.csv"
with out.open("w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["date", "temp_c", "humidity_pct", "wind_kph", "pressure_hpa", "precip_mm"])
    w.writerows(rows)
print(f"wrote {len(rows)} rows to {out}")
