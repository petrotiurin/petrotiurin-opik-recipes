"""Roll llm-span usage and cost up to the CrewAI agent that made each call."""

from collections import defaultdict
from typing import Any, Iterable


def agent_name(span: Any, by_id: dict[str, Any]) -> str:
    """Walk up to the span whose parent is a 'Task: ...' span: that span is the agent."""
    cur = span
    while cur is not None:
        parent = by_id.get(cur.parent_span_id)
        if parent is not None and (parent.name or "").startswith("Task:"):
            return cur.name
        cur = parent
    return "(no agent)"


def per_agent_totals(spans: Iterable[Any]) -> dict[str, dict[str, float]]:
    """Sum calls, tokens and cost of llm spans per agent. Null costs are counted, not hidden."""
    spans = list(spans)
    by_id = {s.id: s for s in spans}
    totals: dict[str, dict[str, float]] = defaultdict(
        lambda: {"calls": 0, "tokens": 0, "cost": 0.0, "null_cost": 0}
    )
    for s in spans:
        if s.type != "llm":
            continue
        row = totals[agent_name(s, by_id)]
        row["calls"] += 1
        row["tokens"] += (s.usage or {}).get("total_tokens", 0)
        if s.total_estimated_cost is None:
            row["null_cost"] += 1
        else:
            row["cost"] += s.total_estimated_cost
    return dict(totals)
