# crewai-podcast-planner

**One kickoff, one trace, and a dollar figure for every member of the crew.**

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![CrewAI](https://img.shields.io/badge/crewai-1.15%2B-FF5A50?style=flat)
![Opik](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)

When three agents hand each other work, the final answer hides who did what. If the episode plan
comes out too long, or the bill is higher than you expected, which agent was responsible? This
example plans one episode of "Deep Signal", a fictional science podcast, with a three-agent CrewAI
crew, and uses Opik to answer that question: the whole run is one trace, and every agent's LLM call
carries its tokens and cost.

## What you'll build

A sequential crew on `gpt-4o-mini`:

1. **Episode Researcher** reads three note files (field notes, an interview prep sheet, listener
   mail) and extracts the facts, keeping every number.
2. **Segment Producer** turns that into a timed running order that fits a 28-minute show with two
   ad breaks and an "Ask the Expert" slot.
3. **Show-Notes Writer** writes listener-facing show notes from the research and the running order.

Everything is read from `data/notes/`, so there is no web search and no tool setup: only an OpenAI
key. One call, `track_crewai(project_name=..., crew=crew)`, is all the Opik code the crew needs.
`verify.py` then reads the trace back and totals cost per agent.

## See it in Opik

Open the **crewai-podcast-planner** project and the Traces tab. One run gives exactly one trace,
named `kickoff`, with 49 spans. Its input is the notes text and its output is the finished show
notes. Expand it:

- Three `Task: ...` spans sit under the root: `Task: Research the episode`,
  `Task: Plan the running order`, `Task: Write the show notes`.
- Under each task is one span named after the agent (`Episode Researcher`, `Segment Producer`,
  `Show-Notes Writer`), and under that the reasoning flow CrewAI runs for it.
- Each agent has one `chat_completion_create` span of type `llm`, model `gpt-4o-mini-2024-07-18`.
  Click it to see the prompt, the token usage and the estimated cost.

From my run, per agent:

| Agent | Tokens | Cost |
|---|---|---|
| Episode Researcher | 1,165 | $0.000344 |
| Segment Producer | 989 | $0.000353 |
| Show-Notes Writer | 1,442 | $0.000426 |

The trace total is about $0.0011. The writer costs the most because it receives both upstream
outputs. The producer is almost as expensive as the researcher despite fewer tokens, because
output tokens are priced higher than input tokens.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and have an Opik instance reachable (a local install
   defaults to `http://localhost:5173/api/`, workspace `default`).
2. `cp .env.example .env` and set `OPENAI_API_KEY`. For an authenticated deployment such as Opik Cloud
   also set `OPIK_API_KEY`, `OPIK_URL_OVERRIDE` and `OPIK_WORKSPACE`; a local install needs none.
3. `uv sync`
4. `uv run main.py` (about 30 seconds, roughly $0.001).
5. `uv run python verify.py` to print tokens and cost per agent from the newest trace.
6. Run the offline tests: `OPIK_TRACK_DISABLE=true uv run pytest` (no keys needed).

## Poke around

- Edit `data/notes/03-listener-mail.md` to say the show is 40 minutes. Re-run and compare the
  producer's span output to the first run.
- Give only the writer a bigger model (`llm="gpt-4o"` on that agent in `crew.py`) and rerun
  `verify.py` to see the cost shift to one agent.
- Add a fourth agent (say a "Fact Checker" with its own task) and watch a new branch appear
  under the `kickoff` root without touching any Opik code.
- Open the producer's `chat_completion_create` span and check the segment times in its output
  add up to 28 minutes; small models often don't.

## Gotchas we hit

**Cost and usage are empty on the agent spans.** Only the `chat_completion_create` spans of type
`llm` carry tokens and cost; the `Task:` and agent spans are `general` spans and show `null`.
Sum over the llm spans (as `costs.py` does) rather than reading the agent span, and the trace
total is on the trace itself.

**Each agent shows two `call_llm_and_parse` spans but only one `llm` span.** The second one
finishes in about 2 ms and has no child span: it is not a second model call, so there is nothing
to bill. Count `llm` spans (one per agent here), not `call_llm_and_parse` spans, when you want
the number of model calls.

## How it's put together

- `crew.py` — the three agents, three sequential tasks and `load_notes`, which reads the notes folder.
- `main.py` — loads `.env`, calls `track_crewai`, kicks off the crew and flushes.
- `costs.py` — rolls llm-span tokens and cost up to the agent that made each call.
- `verify.py` — reads the newest trace back from Opik and prints the per-agent table.
- `data/notes/` — the fictional episode notes.
- `tests/test_planner.py` — offline tests for note loading, crew shape, cost roll-up, and a traced function with tracking disabled.
- `.env.example` — the keys and optional Opik settings.

*built with Opik · inspired by Opik's examples and documentation*
