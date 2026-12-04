"""Question answering over the trail-guide index."""

from llama_index.core import Settings
from llama_index.core.base.response.schema import Response
from llama_index.core.query_engine import BaseQueryEngine
from llama_index.llms.openai import OpenAI

from .indexing import load_index

SYSTEM_HINT = (
    "You are a trail-guide assistant for Alder Ridge National Park. Answer only from the "
    "retrieved guide excerpts. State figures exactly (distances, fees, dates, litres). "
    "If the excerpts do not cover the question, say so."
)


def make_query_engine(top_k: int = 3) -> BaseQueryEngine:
    Settings.llm = OpenAI(model="gpt-4o-mini", temperature=0.0)
    return load_index().as_query_engine(similarity_top_k=top_k)


def format_question(question: str) -> str:
    return f"{SYSTEM_HINT}\n\nQuestion: {question}"


def ask(engine: BaseQueryEngine, question: str) -> Response:
    """Run one question; with the Opik handler on this is one trace."""
    return engine.query(format_question(question))


def answer_with_excerpts(engine: BaseQueryEngine, question: str) -> dict:
    """Answer plus the retrieved chunk texts, so a judge can check the answer against them."""
    response = ask(engine, question)
    return {"answer": str(response), "retrieved_excerpts": [n.text for n in response.source_nodes]}
