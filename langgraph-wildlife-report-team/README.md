# langgraph-wildlife-report-team

*A planner, a researcher that loops, and a writer: one seasonal wildlife report, one trace, and a price tag on every agent.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![LangGraph](https://img.shields.io/badge/langgraph-0.4%2B-1C3C3C?style=flat)
![Opik](https://img.shields.io/badge/Opik-2.4.7-2f54eb?style=flat)

When a team of agents writes something wrong or costs more than you expected, the final text doesn't tell you which agent is to blame, or how many times the research loop actually went round. This example is a small LangGraph team that writes the autumn wildlife report for **Heronmere Fen Reserve** (fictional) from twenty dated ranger field notes, and logs the whole run to Opik as a single trace: the graph drawing, every node pass, and tokens and dollars per agent.

## What you'll build

- **planner** turns the season into four research questions.
- **researcher** runs once per question (a conditional edge loops it back to itself), pulling the best-matching notes from `data/` with a small keyword search, and answers from them.
- **writer** composes the report from the four findings.
- `costs.py` reads the finished trace back from Opik and prints tokens and cost per agent.

## See it in Opik

Open the `langgraph-wildlife-report-team` project and its **Traces** tab. One run is one trace of 18 spans lasting about 13 seconds. Inside it:

- The **agent graph** view shows `planner → researcher → writer`, with the researcher's self-loop. The trace metadata carries the graph definition because the compiled graph, not just the LLM calls, was wrapped.
- The span list is flat at the top level: `planner`, then `researcher` four times (LangGraph steps 2 to 5), then `writer`. Each node span holds its own `ChatOpenAI` llm span (`gpt-4o-mini`) with prompt, completion, token usage and cost; the researcher passes also hold a `route_research` span showing the loop decision.
- Total for the run: 2,507 tokens and about **$0.00067**. Per agent that was planner $0.00008 (269 tokens), researcher $0.00030 across four calls (1,438 tokens), writer $0.00029 (800 tokens). The writer costs as much as the whole research loop.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and have an Opik instance (local install, or Opik Cloud).
2. `cp .env.example .env` and set `OPENAI_API_KEY`. If your Opik is not at the default `http://localhost:5173/api/` with workspace `default`, set `OPIK_URL_OVERRIDE` and `OPIK_WORKSPACE`; add `OPIK_API_KEY` only for authenticated deployments.
3. `uv run main.py` prints the four questions and the report (about 15 to 20 seconds).
4. `uv run python costs.py` prints the per-agent table from the trace you just made.
5. `uv run pytest` runs the offline tests. They need no keys; to rule out Opik entirely use `env -u OPENAI_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`.

## Poke around

- Change `{"season": "Autumn"}` in `main.py` to `Winter` and compare the cost split.
- Ask the planner for 8 questions: the researcher loop gets longer and so does its share of the bill.
- Click the `ChatOpenAI` span in a researcher pass and compare its prompt to the question; check whether the note it needed was in the excerpts.
- Swap `MODEL` for `gpt-4.1-mini` and rerun `costs.py` to see the same graph at a different price.

## Gotchas we hit

**The node spans show no cost.** The `planner`, `researcher` and `writer` spans are `general` spans, so their cost column is empty; only the nested `ChatOpenAI` llm spans are priced. Group the llm spans by the `langgraph_node` metadata key, as `costs.py` does with `span.metadata["langgraph_node"]`.

**The report says "no mammal data" though the notes have it.** The first plan asked about "tracks, scat" and "trends", words the rangers never wrote, so the keyword search missed the water vole and visitor notes. The planner prompt now tells it to use field-note vocabulary and to name the season in each question. Opening the researcher's llm span in Opik shows the excerpts it was given, which is how you spot this.

## How it's put together

- `main.py`: the three agents, the routing function, the graph, and the `OpikTracer` / `track_langgraph` wrapping.
- `notes.py`: loads the field notes and ranks them with a rarity-weighted keyword search.
- `costs.py`: queries Opik for the latest trace and sums tokens and cost per node.
- `data/`: four season files of dated ranger notes.
- `tests/test_team.py`: search, routing, the researcher with a stubbed model, the wrapped graph with tracking disabled, and the cost grouping.
- `tests/conftest.py`: placeholder key so the tests run without credentials.

*built with Opik · inspired by Opik's examples and documentation*
