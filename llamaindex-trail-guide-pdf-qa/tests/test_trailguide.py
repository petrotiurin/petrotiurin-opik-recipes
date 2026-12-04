"""Offline tests: no keys, no network; the LLM and embeddings are LlamaIndex mocks."""

from llama_index.core import Document, Settings, VectorStoreIndex
from llama_index.core.embeddings import MockEmbedding
from llama_index.core.llms import MockLLM

from trailguide import qa
from trailguide.indexing import enable_tracing
from trailguide.pdfgen import GUIDES, generate_pdfs
from trailguide.suite import GLOBAL_ASSERTIONS, SUITE_ITEMS


def _engine():
    Settings.llm = MockLLM()
    Settings.embed_model = MockEmbedding(embed_dim=8)
    docs = [Document(text="Heron Falls Loop is easy, 3.2 km.")]
    return VectorStoreIndex.from_documents(docs).as_query_engine(similarity_top_k=1)


def test_generate_pdfs_and_text(tmp_path):
    from llama_index.core import SimpleDirectoryReader
    paths = generate_pdfs(tmp_path)
    assert len(paths) == len(GUIDES)
    text = " ".join(d.text for d in SimpleDirectoryReader(str(tmp_path)).load_data())
    assert "Tamarack Creek" in text and "$12 per person" in text


def test_prompt_formatting():
    prompt = qa.format_question("Is it open?")
    assert prompt.startswith(qa.SYSTEM_HINT) and prompt.endswith("Question: Is it open?")


def test_suite_items_are_well_formed():
    assert GLOBAL_ASSERTIONS
    for item in SUITE_ITEMS:
        assert item["section"] and item["question"] and item["assertions"]


def test_answer_with_excerpts_with_tracing_enabled_but_tracking_disabled(monkeypatch):
    # With OPIK_TRACK_DISABLE set, enable_tracing() installs no handler, so nothing reaches Opik.
    monkeypatch.setenv("OPIK_TRACK_DISABLE", "true")
    enable_tracing()
    out = qa.answer_with_excerpts(_engine(), "How long is Heron Falls Loop?")
    assert out["answer"]
    assert out["retrieved_excerpts"] == ["Heron Falls Loop is easy, 3.2 km."]
