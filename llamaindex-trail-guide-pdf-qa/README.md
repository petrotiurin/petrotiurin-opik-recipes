<div align="center">

# Alder Ridge Trail-Guide Q&A

**`llamaindex-trail-guide-pdf-qa`**

*Ask the park's PDF trail guides about permits, water and closures, then see which section answered.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![LlamaIndex](https://img.shields.io/badge/llama--index-0.14-6a4c93?style=flat)
![Opik](https://img.shields.io/badge/Opik-2.4.7-2f54eb?style=flat)

</div>

---

Trail information is the kind of answer where a wrong digit sends someone up a
closed ridge with one litre of water. This project answers hiking questions
about a fictional park, Alder Ridge National Park, from four small PDF guides
(difficulty, permits and fees, water and safety, closures and seasons) using
LlamaIndex and `gpt-4o-mini`. The interesting part is how you find out *why* an
answer is wrong, and how you stop it being wrong again: Opik's LlamaIndex
integration separates retrieval from synthesis in every trace, and a test suite
with one item per guide section pins the facts down in plain English.

## What you'll build

A small `trailguide` package with a three-command CLI:

- `trailguide build` generates the four guide PDFs with reportlab into `data/pdfs/`
  (committed too, so you can read them), embeds them and saves a vector index.
- `trailguide ask "..."` answers one question, or three built-in ones if you give none.
- `trailguide suite` runs a 7-item test suite. Each item targets one section of
  one PDF, has one or two assertions such as "The answer names Tamarack Creek at
  km 4.5", plus two global assertions (no invented numbers, answers the question).
  Every item runs 3 times and must pass at least 2, which absorbs judge noise.

## See it in Opik

Open the **`llamaindex-trail-guide-pdf-qa`** project. After a full run it holds
24 traces: 3 named `query` (from `ask`) and 21 named `evaluation_task` (7 suite
items x 3 runs).

Click a `query` trace. Under it is the shape of a RAG answer: a `retrieve` span
containing an `embedding` span (the question being vectorised) whose output is
the retrieved excerpts, then a `synthesize` span containing `templating` and an
`llm` span. The `llm` span is `gpt-4o-mini` with prompt and completion tokens
(about 800 prompt tokens, mostly retrieved text) and a non-null cost of roughly
$0.00015. If the bot says the wrong thing, read the `retrieve` output first: if
the right section is missing, fix indexing; if it is there, fix the prompt.

Inside an `evaluation_task` trace you get the same tree plus the judge: an
extra `llm` span (`completion`) from the grading model, under `metrics_calculation`.

Then open **Test suites** (or the experiment link printed by `suite`). The
latest run scored a 100% pass rate, 7 of 7 items, and each assertion shows
"100% passed (3/3)". Because items are named by section ("permits-and-fees 3.
Cinder Notch Summit Permit"), a regression tells you which paragraph of which
PDF the system no longer answers from.

## Run it yourself

1. `cp .env.example .env` and add `OPENAI_API_KEY` (a repo-root `.env` also works).
2. Point at your Opik. Local default needs nothing. Otherwise export
   `OPIK_URL_OVERRIDE` (default install: `http://localhost:5173/api/`),
   `OPIK_WORKSPACE` (default `default`) and, only for authenticated deployments
   such as Opik Cloud, `OPIK_API_KEY`.
3. `uv sync`
4. `uv run trailguide build`
5. `uv run trailguide ask` (or `uv run trailguide ask "Is Heron Falls Loop open in winter?"`)
6. `uv run trailguide suite` (about a minute)

A full run costs a few cents. Offline tests need no keys:
`env -u OPENAI_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`.

## Poke around

- Ask something not in the guides ("Is there a shuttle to the trailhead?") and
  check that retrieval returns unrelated chunks and the answer says it does not know.
- Change a fact in `pdfgen.py` (permits to `$15`), re-run `build` and `suite`:
  the camping-permit assertions fail and name the section.
- Set `top_k=1` in `qa.make_query_engine` and see which questions that span two
  sections break.
- Add a section to `GUIDES` and a matching item to `SUITE_ITEMS`; inserting is
  idempotent, so existing items are not duplicated.

## Gotchas we hit

**Symptom:** `ValueError: No files found in .../data/pdfs` even though the PDFs exist.
**Cause:** `SimpleDirectoryReader` skips any path containing a dot-directory, and a
checkout under a hidden folder looks empty to it.
**Fix:** `SimpleDirectoryReader(dir, required_exts=[".pdf"], exclude_hidden=False)`.

**Symptom:** with a persisted index, all `ask` questions land in one trace named
`index_construction` (24 spans), not one trace per question.
**Cause:** loading the index opens an `index_construction` trace through the
LlamaIndex handler that is never closed, so later queries nest inside it.
**Fix:** `set_global_handler("opik", skip_index_construction_trace=True)`. The
trade-off: index building itself is not traced.

**Symptom:** unit tests run with `OPIK_TRACK_DISABLE=true` still add `query` traces to your project.
**Cause:** the LlamaIndex handler installed by `set_global_handler("opik")` does not honour that flag.
**Fix:** don't install it when tracking is off: `if OpikConfig().track_disable: return` (`from opik.config import OpikConfig`), as in `enable_tracing()`.

## How it's put together

- `src/trailguide/__init__.py` - paths and the Opik project name.
- `src/trailguide/pdfgen.py` - the fictional guide text and reportlab PDF writer.
- `src/trailguide/indexing.py` - reader, vector index persistence, Opik handler.
- `src/trailguide/qa.py` - query engine, prompt hint, answer + excerpts helper.
- `src/trailguide/suite.py` - section-level test suite, execution policy, `run_tests`.
- `src/trailguide/cli.py` - `build`, `ask`, `suite`.
- `data/pdfs/` - the generated guides.
- `tests/test_trailguide.py` - offline tests with LlamaIndex mock LLM/embeddings.

---

*built with Opik · inspired by Opik's examples and documentation*
