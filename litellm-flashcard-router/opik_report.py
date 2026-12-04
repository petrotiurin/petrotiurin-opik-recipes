"""Print the per-model cost/latency table from what Opik stored (not from local timers)."""

import os
from datetime import datetime

from dotenv import load_dotenv

load_dotenv(override=False)
os.environ["OPIK_PROJECT_NAME"] = "litellm-flashcard-router"

import opik  # noqa: E402

PROJECT = "litellm-flashcard-router"


def aggregate(spans: list[dict]) -> dict[str, dict]:
    """Group span dicts (model, cost, tokens, seconds) by model."""
    out: dict[str, dict] = {}
    for s in spans:
        a = out.setdefault(s["model"], {"calls": 0, "cost": 0.0, "null_cost": 0, "tokens": 0, "secs": 0.0})
        a["calls"] += 1
        a["tokens"] += s["tokens"]
        a["secs"] += s["seconds"]
        if s["cost"] is None:
            a["null_cost"] += 1
        else:
            a["cost"] += s["cost"]
    return out


def format_report(agg: dict[str, dict]) -> str:
    head = f"{'Model (as stored in Opik)':<30} {'Calls':>5} {'Tokens':>7} {'Cost (USD)':>11} {'Cost/call':>10} {'Mean latency':>13} {'Null cost':>9}"
    rows = [head, "-" * len(head)]
    for model, a in sorted(agg.items()):
        rows.append(
            f"{model:<30} {a['calls']:>5} {a['tokens']:>7} {a['cost']:>11.6f} "
            f"{a['cost'] / a['calls']:>10.6f} {a['secs'] / a['calls']:>12.2f}s {a['null_cost']:>9}"
        )
    return "\n".join(rows)


def main() -> None:
    client = opik.Opik(project_name=PROJECT)
    # search_spans reads the llm spans the OpikLogger callback stored: the same rows the
    # Opik Spans tab shows with model, estimated cost and duration columns.
    found = client.search_spans(project_name=PROJECT, filter_string='type = "llm"', max_results=1000)
    spans = [
        {
            "model": s.model or "unknown",
            "cost": s.total_estimated_cost,
            "tokens": (s.usage or {}).get("total_tokens", 0),
            "seconds": (datetime.fromisoformat(str(s.end_time)) - datetime.fromisoformat(str(s.start_time))).total_seconds(),
        }
        for s in found
    ]
    print(format_report(aggregate(spans)))


if __name__ == "__main__":
    main()
