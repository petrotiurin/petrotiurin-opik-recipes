"""Read the latest kickoff trace back from Opik and print tokens and cost per agent."""

from pathlib import Path

import opik
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)

from costs import per_agent_totals  # noqa: E402

PROJECT = "crewai-podcast-planner"


def main() -> None:
    client = opik.Opik(project_name=PROJECT)
    traces = client.search_traces(project_name=PROJECT, max_results=50)
    print(f"traces in project: {len(traces)}")
    trace = traces[0]  # newest first
    spans = client.search_spans(project_name=PROJECT, trace_id=trace.id, max_results=500)
    print(f"latest trace {trace.name!r}: {len(spans)} spans")
    for agent, r in per_agent_totals(spans).items():
        print(
            f"{agent:22s} calls={r['calls']} tokens={r['tokens']} "
            f"cost=${r['cost']:.6f} null_cost_spans={r['null_cost']}"
        )
    print(f"trace total cost: {trace.total_estimated_cost}")


if __name__ == "__main__":
    main()
