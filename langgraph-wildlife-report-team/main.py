"""A planner, researcher and writer team that writes a seasonal wildlife report.

The planner turns a season into several research questions, the researcher
loops over them one at a time against the ranger field notes in data/, and
the writer composes the report.
"""

import pathlib

import dotenv

# Provider keys live in the repo-root .env; already-set env vars win.
dotenv.load_dotenv(pathlib.Path(__file__).parents[1] / ".env", override=False)

from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph
from opik.integrations.langchain import OpikTracer, track_langgraph
from pydantic import BaseModel, Field
from typing_extensions import TypedDict

from notes import load_notes, search

PROJECT_NAME = "langgraph-wildlife-report-team"
MODEL = "gpt-4o-mini"
llm = ChatOpenAI(model=MODEL, temperature=0)
NOTES = load_notes()


class Finding(TypedDict):
    question: str
    answer: str
    sources: list[str]


class TeamState(TypedDict):
    season: str
    questions: list[str]
    findings: list[Finding]
    report: str


class ResearchPlan(BaseModel):
    """The planner's output."""

    questions: list[str] = Field(description="4 research questions for the season report")


def planner(state: TeamState) -> dict:
    """Turn the season into research questions about birds, mammals, habitat and visitors."""
    plan = llm.with_structured_output(ResearchPlan).invoke([
        ("system",
         "You lead the team that writes the seasonal wildlife report for Heronmere Fen "
         "Reserve, working only from ranger field notes (dated observations: bird counts, "
         "water levels, mammal signs, visitor numbers). Write exactly 4 concrete research "
         "questions for the given season: birds, mammals, habitat and water, and visitors. "
         "Phrase each with the words rangers use in their notes (counts, lapwing, "
         "water vole latrines, water level at the sluice gauge, visitors at the hides), "
         "and name the season in every question."),
        ("user", f"Season: {state['season']}"),
    ])
    return {"questions": plan.questions, "findings": []}


def researcher(state: TeamState) -> dict:
    """Answer the next open question from the best-matching field notes."""
    question = state["questions"][len(state["findings"])]
    hits = search(question, NOTES)
    excerpts = "\n\n---\n\n".join(f"[{h['source']}]\n{h['text']}" for h in hits)
    answer = llm.invoke([
        ("system",
         "You are a field researcher. Answer using only the note excerpts below. Quote "
         "dates and counts and name the source file. If the notes do not answer, say so.\n\n"
         + excerpts),
        ("user", question),
    ])
    finding: Finding = {
        "question": question,
        "answer": answer.content,
        "sources": sorted({h["source"] for h in hits}),
    }
    return {"findings": state["findings"] + [finding]}


def route_research(state: TeamState) -> str:
    """Loop back to the researcher until every question has a finding."""
    return "researcher" if len(state["findings"]) < len(state["questions"]) else "writer"


def writer(state: TeamState) -> dict:
    """Compose the seasonal report from the findings."""
    notes = "\n\n".join(
        f"### {f['question']}\n{f['answer']}\n(Sources: {', '.join(f['sources'])})"
        for f in state["findings"]
    )
    report = llm.invoke([
        ("system",
         "You are the team's writer. Write the seasonal wildlife report in markdown: a "
         "two-sentence overview, one short section per finding, and three priorities for "
         "the next season. Use only the notes below; keep numbers and source files "
         "accurate. Under 400 words.\n\n" + notes),
        ("user", f"Season: {state['season']}"),
    ])
    return {"report": report.content}


def build_graph() -> StateGraph:
    graph = StateGraph(TeamState)
    graph.add_node("planner", planner)
    graph.add_node("researcher", researcher)
    graph.add_node("writer", writer)
    graph.add_edge(START, "planner")
    graph.add_edge("planner", "researcher")
    graph.add_conditional_edges(
        "researcher", route_research, {"researcher": "researcher", "writer": "writer"}
    )
    graph.add_edge("writer", END)
    return graph


# track_langgraph attaches the tracer to the compiled graph: each run becomes one trace
# with the graph drawing (agent-graph view), one span per node pass and nested llm spans.
opik_tracer = OpikTracer(project_name=PROJECT_NAME)
app = track_langgraph(build_graph().compile(), opik_tracer)


def main() -> None:
    result = app.invoke({"season": "Autumn"})
    print("Research questions:")
    for i, q in enumerate(result["questions"], 1):
        print(f"  {i}. {q}")
    print(f"\n{result['report']}")
    # Flush so the short-lived script doesn't exit before the trace is sent.
    opik_tracer.flush()


if __name__ == "__main__":
    main()
