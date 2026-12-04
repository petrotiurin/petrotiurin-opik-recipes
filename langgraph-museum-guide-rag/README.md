# langgraph-museum-guide-rag

*Ask a fictional maritime museum's visitor guide anything, then see in Opik what it retrieved, what it said, and how it scored.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-retrieve%20%E2%86%92%20generate-1C3C3C?style=flat)
![Opik](https://img.shields.io/badge/Opik-2.4.7-2f54eb?style=flat)

A visitor asks "can my 6-year-old come on the Lantern keeper's tour?" and the
assistant answers confidently. Was that answer read out of the guide, or invented?
And when you change how many guide sections you feed the model, does it get better
or worse? Without traces and scores you are guessing.

## What you'll build

A small RAG assistant for the (invented) Harbourlight Maritime Museum. The guide
lives in four markdown pages under `docs/` (exhibits, opening hours and tickets,
accessibility, tours). A two-node LangGraph graph embeds the question, **retrieves**
the top-k guide sections from an in-memory vector store, then **generates** an answer
with `gpt-4o-mini` using only those sections. `main.py` asks four questions (one the
guide cannot answer), then builds a 7-question dataset and runs two experiments,
`guide-top3` and `guide-top1`, scored by Opik's `Hallucination` and `ContextPrecision`
judges.

## See it in Opik

Open the **langgraph-museum-guide-rag** project.

- **Traces tab.** The four demo questions appear as traces named `LangGraph`. Open one
  (for example the gift-voucher question): the tree has a `retrieve` span containing a
  `retrieve_sections` span of type *tool* (input: the question, output: the three guide
  sections fetched; wrapping retrieval in a named `@opik.track` function guarantees this span), and a `generate` span containing a `ChatOpenAI` *llm* span with the
  full prompt, the completion, token usage and cost. The voucher trace shows retrieval
  returning only loosely related sections and the answer being "I don't know." That
  retrieval-versus-answer split is the first thing to check when an answer is wrong.
  The 14 experiment items appear as `evaluation_task` traces with the same graph nested
  inside, plus the judge calls.
- **Experiments.** Compare `guide-top3` and `guide-top1` (7 items each). In our run
  `guide-top3` scored `context_precision_metric` 0.71 and `hallucination_metric` 0.11;
  `guide-top1` scored 0.60 and 0.22. Scores vary a little between runs because the
  judges are LLMs, but keeping only one section consistently lowers precision and can
  push the model to fill gaps. Click an experiment row to jump to that item's trace.
- **Datasets.** `langgraph-museum-guide-rag` holds the 7 questions with expected answers.

A full run took about two minutes and a few cents.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and a running Opik (local install or Opik Cloud).
2. `cp .env.example .env` and set `OPENAI_API_KEY`.
3. Point at your Opik. A default local install needs nothing; otherwise export
   `OPIK_URL_OVERRIDE` (local default `http://localhost:5173/api/`), `OPIK_WORKSPACE`
   (local default `default`) and, for authenticated deployments such as Opik Cloud,
   `OPIK_API_KEY`, or run `opik configure`.
4. `uv run main.py`
5. Open the project `langgraph-museum-guide-rag` in Opik.

Offline tests (no keys, no Opik traffic): `OPIK_TRACK_DISABLE=true uv run pytest`

## Poke around

- Edit a fact in `docs/accessibility.md` (say, a 60 cm doorway) and rerun: the answer
  repeats it and `Hallucination` stays low, because it grades against the retrieved
  text, not the truth.
- Change `ks=(3, 1)` in `evals.py` to `(5, 3, 1)` and compare three experiments.
- Add a question that spans two pages (tour price and accessibility of the meeting point)
  and see which experiment loses a section.
- Swap the model in `make_app` and compare cost per trace.

## Gotchas we hit

**The evaluate() project warning.** Symptom: `OPIK: The project_name parameter of
evaluate() is deprecated ... The dataset's project will be used`. Cause: in this Opik
version the experiment's project comes from the dataset. Fix: create the dataset
through a client built with the project, `opik.Opik(project_name=...)`, and don't pass
`project_name` to `evaluate()`.

**`cosine_similarity requires numpy`.** Symptom: `ImportError` at retrieval time.
Cause: `InMemoryVectorStore` needs numpy but doesn't depend on it. Fix: add `numpy` to
your dependencies.

## How it's put together

- `guide.py` - chunking, embedding retriever (tool span), the LangGraph graph and the Opik tracer wrapper.
- `evals.py` - the dataset and the two experiments with `Hallucination` and `ContextPrecision`.
- `main.py` - the demo questions, then the experiments, then the flush.
- `docs/` - the four guide pages for the fictional museum.
- `tests/test_guide.py` - offline tests: chunking, prompt format, graph with a stub model and a traced function, dataset shape.
- `pyproject.toml`, `.env.example`, `.gitignore` - setup.

*built with Opik · inspired by Opik's examples and documentation*
