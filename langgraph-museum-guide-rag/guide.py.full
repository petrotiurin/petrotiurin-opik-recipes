"""A two-node LangGraph graph (retrieve -> generate) over a museum gallery guide."""

import pathlib
from typing import Callable

from langchain_core.vectorstores import InMemoryVectorStore
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langgraph.graph import END, START, StateGraph
from typing_extensions import TypedDict

import opik
from opik.integrations.langchain import OpikTracer, track_langgraph

PROJECT_NAME = "langgraph-museum-guide-rag"

DOCS_DIR = pathlib.Path(__file__).parent / "docs"

SYSTEM_PROMPT = (
    "You are the visitor assistant for the Harbourlight Maritime Museum. "
    "Answer using only the guide excerpts below. If they do not cover the "
    "question, say you don't know. Be concise.\n\n"
)


class State(TypedDict):
    question: str
    context: list[str]
    answer: str


def load_chunks(docs_dir: pathlib.Path = DOCS_DIR) -> list[str]:
    """One chunk per '##' section, prefixed with the page title."""
    chunks = []
    for path in sorted(docs_dir.glob("*.md")):
        title, *sections = path.read_text().split("\n## ")
        for section in sections:
            chunks.append(f"{title.strip()}\n\n## {section.strip()}")
    return chunks


def build_retriever(k: int = 3) -> Callable[[str], list[str]]:
    """Embed the guide in memory and return a question -> top-k sections function."""
    store = InMemoryVectorStore.from_texts(
        load_chunks(), OpenAIEmbeddings(model="text-embedding-3-small")
    )

    # A named tool span: retrieval shows up as "retrieve_sections" with the question in
    # and the sections out, even if the LangChain retriever run is dropped by the tracer.
    @opik.track(name="retrieve_sections", type="tool", project_name=PROJECT_NAME)
    def retrieve_sections(question: str) -> list[str]:
        return [d.page_content for d in store.similarity_search(question, k=k)]

    return retrieve_sections


def format_prompt(context: list[str]) -> str:
    return SYSTEM_PROMPT + "\n\n---\n\n".join(context)


def build_graph(retrieve_fn: Callable[[str], list[str]], llm):
    def retrieve(state: State) -> dict:
        return {"context": retrieve_fn(state["question"])}

    def generate(state: State) -> dict:
        reply = llm.invoke([("system", format_prompt(state["context"])), ("user", state["question"])])
        return {"answer": reply.content}

    graph = StateGraph(State)
    graph.add_node("retrieve", retrieve)
    graph.add_node("generate", generate)
    graph.add_edge(START, "retrieve")
    graph.add_edge("retrieve", "generate")
    graph.add_edge("generate", END)
    compiled = graph.compile()
    # track_langgraph attaches an OpikTracer: each invoke() becomes one trace with
    # retrieve / generate node spans and the ChatOpenAI llm span (tokens, cost) nested inside.
    return track_langgraph(compiled, OpikTracer(project_name=PROJECT_NAME))


def make_app(k: int = 3):
    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
    return build_graph(build_retriever(k), llm)
