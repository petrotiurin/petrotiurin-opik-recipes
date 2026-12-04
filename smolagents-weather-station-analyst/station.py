"""Ground-truth checks for the weather CSV, used to grade the agent's answers."""

from datetime import date, timedelta

import pandas as pd


def load(path) -> pd.DataFrame:
    return pd.read_csv(path, parse_dates=["date"])


def missing_days(df: pd.DataFrame) -> list[date]:
    """Calendar days between first and last reading with no row."""
    full = pd.date_range(df["date"].min(), df["date"].max(), freq="D")
    return [d.date() for d in full.difference(df["date"])]


def stuck_runs(df: pd.DataFrame, column: str, min_len: int = 4) -> list[tuple[date, date]]:
    """(start, end) of runs where a sensor repeats one identical value."""
    runs, start, prev = [], None, None
    vals = list(zip(df["date"], df[column]))
    for i, (d, v) in enumerate(vals):
        if v == prev:
            start = start or vals[i - 1][0]
        else:
            if start is not None and (vals[i - 1][0] - start).days + 1 >= min_len:
                runs.append((start.date(), vals[i - 1][0].date()))
            start = None
        prev = v
    if start is not None and (vals[-1][0] - start).days + 1 >= min_len:
        runs.append((start.date(), vals[-1][0].date()))
    return runs


def sentinel_days(df: pd.DataFrame, column: str, sentinel: float = -999) -> list[date]:
    return [d.date() for d in df.loc[df[column] == sentinel, "date"]]


def ground_truth(df: pd.DataFrame) -> dict:
    return {
        "missing_days": [d.isoformat() for d in missing_days(df)],
        "stuck_wind": [(a.isoformat(), b.isoformat()) for a, b in stuck_runs(df, "wind_kph")],
        "pressure_sentinels": [d.isoformat() for d in sentinel_days(df, "pressure_hpa")],
    }
