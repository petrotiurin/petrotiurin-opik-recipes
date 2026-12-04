from types import SimpleNamespace

import opik
import pytest

from costs import per_agent_totals
from crew import build_crew, load_notes


def span(id, name, type="general", parent=None, tokens=0, cost=None):
    return SimpleNamespace(
        id=id, name=name, type=type, parent_span_id=parent,
        usage={"total_tokens": tokens} if tokens else None, total_estimated_cost=cost,
    )


def test_load_notes_reads_all_files_in_order(tmp_path):
    (tmp_path / "b.md").write_text("second")
    (tmp_path / "a.md").write_text("first")
    text = load_notes(tmp_path)
    assert text.index("a.md") < text.index("b.md")
    assert "first" in text and "second" in text


def test_load_notes_rejects_empty_folder(tmp_path):
    with pytest.raises(FileNotFoundError):
        load_notes(tmp_path)


def test_bundled_notes_cover_the_show_format():
    assert "28 minutes" in load_notes()


def test_crew_has_three_sequential_agents_with_context():
    crew = build_crew()
    assert [a.role for a in crew.agents] == ["Episode Researcher", "Segment Producer", "Show-Notes Writer"]
    assert len(crew.tasks) == 3
    assert crew.tasks[2].context == [crew.tasks[0], crew.tasks[1]]


def test_per_agent_totals_rolls_llm_spans_up_to_the_agent():
    spans = [
        span("k", "kickoff"),
        span("t1", "Task: Research", parent="k"),
        span("a1", "Researcher", parent="t1"),
        span("f1", "Flow.kickoff_async", parent="a1"),
        span("l1", "chat_completion_create", "llm", parent="f1", tokens=100, cost=0.001),
        span("t2", "Task: Plan", parent="k"),
        span("a2", "Producer", parent="t2"),
        span("l2", "chat_completion_create", "llm", parent="a2", tokens=50),
    ]
    totals = per_agent_totals(spans)
    assert totals["Researcher"] == {"calls": 1, "tokens": 100, "cost": 0.001, "null_cost": 0}
    assert totals["Producer"]["null_cost"] == 1  # a null cost is surfaced, not silently zero


def test_traced_function_runs_with_tracking_disabled(monkeypatch):
    monkeypatch.setenv("OPIK_TRACK_DISABLE", "true")

    @opik.track(name="notes_word_count")
    def word_count() -> int:
        return len(load_notes().split())

    assert word_count() > 100
