"""Offline tests: no provider keys, Opik tracking disabled."""

import pathlib

from langchain_core.messages import AIMessage

import guide
from evals import DATASET_ITEMS


class FakeLLM:
    def __init__(self):
        self.messages = None

    def invoke(self, messages):
        self.messages = messages
        return AIMessage(content="fake answer")


def test_load_chunks_splits_on_sections():
    chunks = guide.load_chunks()
    assert len(chunks) == 16
    assert all(c.startswith("# ") and "\n\n## " in c for c in chunks)


def test_load_chunks_custom_dir(tmp_path: pathlib.Path):
    (tmp_path / "a.md").write_text("# T\n\n## One\nx\n\n## Two\ny\n")
    assert len(guide.load_chunks(tmp_path)) == 2


def test_format_prompt_joins_sections():
    prompt = guide.format_prompt(["A", "B"])
    assert prompt.startswith(guide.SYSTEM_PROMPT) and "A\n\n---\n\nB" in prompt


def test_graph_runs_through_traced_function():
    # The graph and the tracer wrapper run with tracking disabled; stubs replace model calls.
    llm = FakeLLM()
    import opik

    @opik.track(type="tool")
    def fake_retrieve(question: str) -> list[str]:
        return ["Opening hours: 10:00 to 17:00"]

    app = guide.build_graph(fake_retrieve, llm)
    result = app.invoke({"question": "When do you open?"})
    assert result["answer"] == "fake answer"
    assert result["context"] == ["Opening hours: 10:00 to 17:00"]
    assert "10:00 to 17:00" in llm.messages[0][1]


def test_dataset_items_are_complete():
    assert len(DATASET_ITEMS) >= 6
    assert all(i["question"] and i["expected_output"] for i in DATASET_ITEMS)
