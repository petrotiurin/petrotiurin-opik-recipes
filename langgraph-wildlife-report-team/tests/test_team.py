from types import SimpleNamespace

import main
from costs import cost_by_node
from notes import load_notes, search


def test_load_notes_splits_on_dated_sections():
    notes = load_notes()
    assert len(notes) == 20
    assert {n["source"] for n in notes} == {
        f"{s}-field-notes.md" for s in ("spring", "summer", "autumn", "winter")
    }


def test_search_finds_the_right_note():
    top = search("Autumn water vole latrines on the east ditch", load_notes())[0]
    assert "29 Oct" in top["text"]
    top = search("How many visitors came to the hides in autumn?", load_notes())[0]
    assert "12 Nov" in top["text"]


def test_route_research_loops_until_all_questions_answered():
    state = {"questions": ["a", "b"], "findings": [{}]}
    assert main.route_research(state) == "researcher"
    state["findings"].append({})
    assert main.route_research(state) == "writer"


class FakeLLM:
    """Stands in for ChatOpenAI: returns canned text."""

    def invoke(self, messages):
        return SimpleNamespace(content="Lapwing: 220 (autumn-field-notes.md)")


def test_researcher_adds_one_finding_per_pass(monkeypatch):
    monkeypatch.setattr(main, "llm", FakeLLM())
    state = {"questions": ["Autumn lapwing counts?", "Autumn visitors?"], "findings": []}
    state.update(main.researcher(state))
    assert len(state["findings"]) == 1
    assert state["findings"][0]["question"] == "Autumn lapwing counts?"
    state.update(main.researcher(state))
    assert [f["question"] for f in state["findings"]][1] == "Autumn visitors?"


def test_traced_graph_runs_with_tracking_disabled(monkeypatch):
    # The compiled graph is wrapped by track_langgraph; with tracking disabled it still runs.
    monkeypatch.setattr(main, "llm", FakeLLM())
    monkeypatch.setattr(main, "planner", lambda s: {"questions": ["Autumn lapwing?"], "findings": []})
    app = main.track_langgraph(main.build_graph().compile(), main.opik_tracer)
    result = app.invoke({"season": "Autumn"})
    assert len(result["findings"]) == 1 and result["report"]


def span(node, cost, tokens=100, type="llm"):
    return SimpleNamespace(
        type=type, metadata={"langgraph_node": node}, usage={"total_tokens": tokens},
        total_estimated_cost=cost,
    )


def test_cost_by_node_sums_llm_spans_per_agent():
    rows = cost_by_node([
        span("researcher", 0.001), span("researcher", 0.002), span("writer", 0.01),
        span("writer", None, type="general"),
    ])
    assert rows["researcher"]["calls"] == 2 and abs(rows["researcher"]["cost"] - 0.003) < 1e-9
    assert rows["writer"]["tokens"] == 100


def test_cost_by_node_keeps_missing_cost_as_none():
    assert cost_by_node([span("writer", None)])["writer"]["cost"] is None
