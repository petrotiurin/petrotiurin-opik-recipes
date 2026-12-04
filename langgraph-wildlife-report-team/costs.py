"""Print token usage and cost per agent (LangGraph node) for the latest run in Opik."""

import time
from collections import defaultdict

import dotenv
import opik

PROJECT_NAME = "langgraph-wildlife-report-team"


def cost_by_node(spans) -> dict[str, dict]:
    """Sum tokens and cost of llm spans per LangGraph node; None cost stays None."""
    totals: dict[str, dict] = defaultdict(lambda: {"calls": 0, "tokens": 0, "cost": 0.0})
    for span in spans:
        if span.type != "llm":
            continue
        row = totals[(span.metadata or {}).get("langgraph_node", "unknown")]
        row["calls"] += 1
        row["tokens"] += (span.usage or {}).get("total_tokens", 0)
        row["cost"] = None if span.total_estimated_cost is None or row["cost"] is None \
            else row["cost"] + span.total_estimated_cost
    return dict(totals)


def main() -> None:
    dotenv.load_dotenv(override=False)
    client = opik.Opik(project_name=PROJECT_NAME)
    # Opik fills in span cost server-side shortly after ingestion, so poll briefly.
    for _ in range(10):
        trace = client.search_traces(project_name=PROJECT_NAME, max_results=1)[0]
        spans = client.search_spans(project_name=PROJECT_NAME, trace_id=trace.id, max_results=200)
        rows = cost_by_node(spans)
        if rows and all(r["cost"] is not None for r in rows.values()):
            break
        time.sleep(2)
    print(f"Trace {trace.id}: {len(spans)} spans")
    for node, r in rows.items():
        cost = "null" if r["cost"] is None else f"${r['cost']:.6f}"
        print(f"  {node:<11} {r['calls']} llm call(s)  {r['tokens']:>5} tokens  {cost}")
    total = trace.total_estimated_cost
    print(f"  trace total: {'null' if total is None else f'${total:.6f}'}")


if __name__ == "__main__":
    main()
