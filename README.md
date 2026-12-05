# petrotiurin-opik-recipes

**Twenty-six small, runnable LLM apps — each one wired into [Opik](https://github.com/comet-ml/opik) so you can see exactly what it did, what it cost, and where it went wrong.**

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue)](LICENSE)
![Python](https://img.shields.io/badge/Python-12_recipes-3776AB?logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-11_recipes-3178C6?logo=typescript&logoColor=white)
![Java](https://img.shields.io/badge/Java-1_recipe-ED8B00)
![Low-code](https://img.shields.io/badge/low--code-2_recipes-555)

Every recipe is a complete app you can read in one sitting: a fictional use case with its own offline data, an Opik integration commented line by line, offline tests, and a README that tells you which trace to open and what you should see. Nothing here needs a real dataset or an external API beyond the model provider.

The recipes are grouped by the question they help you answer.

## "What did my app actually do?" — tracing, threads and agents

| Recipe | Stack | What you'll see in Opik |
|---|---|---|
| [openai-ts-energy-coach](openai-ts-energy-coach) | TS · OpenAI + `opik-openai` | Multi-turn chats grouped into threads, cost per turn, a user-feedback score |
| [langchain-fastapi-library-books](langchain-fastapi-library-books) | Py · LangChain + FastAPI | Threads that read as clean transcripts; catalogue search as its own tool span |
| [openai-agents-ts-campus-services](openai-agents-ts-campus-services) | TS · OpenAI Agents SDK | Triage → specialist handoffs and tool calls in one tree, a routing score per turn |
| [mastra-banking-agent](mastra-banking-agent) | TS · Mastra (OTel) | Agent-loop trees with real `execute_tool` spans and their arguments |
| [beeai-lab-equipment-booking](beeai-lab-equipment-booking) | TS · BeeAI (OpenInference) | ReAct iterations, LLM and tool spans, priced via an exporter tweak |
| [smolagents-weather-station-analyst](smolagents-weather-station-analyst) | Py · smolagents (OpenInference) | The pandas code the agent wrote, and what it printed, step by step |
| [langgraph-wildlife-report-team](langgraph-wildlife-report-team) | Py · LangGraph | One deep trace with the research loop in the graph view, cost per agent node |
| [crewai-podcast-planner](crewai-podcast-planner) | Py · CrewAI | One trace per crew kickoff, tokens and dollars per agent |
| [temporal-grant-review](temporal-grant-review) | TS · Temporal + OTel | One trace across client and worker processes, with a retried activity's error |
| [opik-ts-match-recap-pipeline](opik-ts-match-recap-pipeline) | TS · Opik SDK only | Hand-built spans (incl. a guardrail), hand-recorded usage, feedback scores |

## "Is it any good?" — evaluation and test suites

| Recipe | Stack | What you'll see in Opik |
|---|---|---|
| [anthropic-ts-espresso-manual-qa](anthropic-ts-espresso-manual-qa) | TS · Anthropic SDK | A citation test suite with plain-English assertions — 6/6 passing |
| [pydantic-ai-calendar-event-extraction](pydantic-ai-calendar-event-extraction) | Py · Pydantic AI (OTel) | A suite that catches invented values — 4/6, with two honest failures |
| [langgraph-museum-guide-rag](langgraph-museum-guide-rag) | Py · LangGraph RAG | Two experiments (top-3 vs top-1 retrieval) scored for hallucination and context precision |
| [llamaindex-trail-guide-pdf-qa](llamaindex-trail-guide-pdf-qa) | Py · LlamaIndex | Retrieval and synthesis spans over PDFs, a section-level suite |
| [openai-ts-nutrition-labels](openai-ts-nutrition-labels) | TS · OpenAI vision | Label images attached to traces, a suite that fails honestly on a rotated label |
| [whisper-ski-patrol-radio](whisper-ski-patrol-radio) | Py · OpenAI TTS + transcription | Playable MP3s on traces, a judge tamed with three runs per item |

## "Can I make it better?" — prompts and optimization

| Recipe | Stack | What you'll see in Opik |
|---|---|---|
| [opik-ts-alt-text-prompts](opik-ts-alt-text-prompts) | TS · Opik prompt library | Prompt v1 → v2 diff, the same suite at 0/5 and then 5/5 |
| [openai-py-storybook-illustrations](openai-py-storybook-illustrations) | Py · OpenAI images | Generated PNGs attached to traces, an art-direction prompt with two versions |
| [optimizer-home-inspection-classifier](optimizer-home-inspection-classifier) | Py · Opik Agent Optimizer | A score curve across trials (0.756 → 0.878) and the winner saved as a prompt |
| [dspy-fact-check-verifier](dspy-fact-check-verifier) | Py · DSPy | One suite: the raw program at 0/9, the compiled one at 9/9 |
| [litellm-flashcard-router](litellm-flashcard-router) | Py · LiteLLM | The same prompts on two providers, cost and latency side by side |

## "My stack isn't Python or TypeScript" — OpenTelemetry, local models, low-code

| Recipe | Stack | What you'll see in Opik |
|---|---|---|
| [quarkus-langchain4j-pharmacy-faq](quarkus-langchain4j-pharmacy-faq) | Java · Quarkus LangChain4j (OTLP) | JVM spans with prompt and completion text, usage and cost |
| [voltagent-restaurant-reservations](voltagent-restaurant-reservations) | TS · VoltAgent (OTel) | Before/after of mapping spans to `gen_ai.*` so usage and cost land |
| [langchainjs-ollama-boardgame-rules](langchainjs-ollama-boardgame-rules) | TS · LangChain.js + Ollama | A fully local RAG with zero cloud calls, retrieval vs generation misses |
| [n8n-food-bank-volunteers](n8n-food-bank-volunteers) | n8n in Docker | A workflow traced with no code at all, imported headlessly |
| [dify-gym-assistant](dify-gym-assistant) | Dify in Docker | Dify's built-in Opik integration, turned on through its API |

## Running a recipe

1. **Have an Opik to send traces to.** The open-source self-hosted install is the quickest: see the [self-hosting guide](https://www.comet.com/docs/opik/self-host/overview). By default it serves the API at `http://localhost:5173/api/` with workspace `default` and needs no key. Opik Cloud works too.
2. **Fill in the shared `.env`.** Copy [`.env.example`](.env.example) to `.env` at the repo root and add your provider keys. Every recipe walks up to this file, so you set keys once.
3. **Pick a folder and follow its README.** The commands depend on the stack:

   | Stack | Run | Offline tests |
   |---|---|---|
   | Python | `uv sync && uv run main.py` (or the CLI named in the README) | `uv run pytest` |
   | TypeScript | `npm install && npm run demo` | `npm test` |
   | Java | `./run.sh` | — |
   | n8n / Dify | `./setup.sh && ./demo.sh` | — |

   The offline tests need no API keys and no Opik; each README says how tracking is switched off for them.

Each recipe logs to an Opik project named after its folder, so after a run you can open that project and follow along with the README's "See it in Opik" section.

## What's in a recipe

- `README.md` — the problem, what to look for in Opik, a few experiments to try, and the gotchas we hit
- `.env.example` — only the variables that recipe reads
- the app itself, with every Opik touchpoint commented
- `data/` or `docs/` — a small fictional corpus, when the app needs one
- `tests/` — a handful of offline tests, including one that runs a traced function with tracking disabled

Small-model answers vary between runs, so your scores may differ a little from the numbers in each README. The READMEs keep the real results, failures included, because a failing case is usually the most useful thing to look at in a trace.

## License

[Apache 2.0](LICENSE).

---

<sub>Inspired by [Opik](https://github.com/comet-ml/opik)'s examples and [documentation](https://www.comet.com/docs/opik/).</sub>
