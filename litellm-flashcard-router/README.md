# litellm-flashcard-router

*Six invented words, two model providers, one table that says which is cheaper and which is faster.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![LiteLLM](https://img.shields.io/badge/litellm-1.79%2B-1C7ED6?style=flat)
![Opik](https://img.shields.io/badge/Opik-2.4%2B-2f54eb?style=flat)

You have a task (here: language-learning flashcards) and two candidate models from two vendors. Before you pick one you want hard numbers: what does each cost per card, how long does it take, and are the answers usable? Each vendor reports usage differently, so these numbers usually end up copied into a spreadsheet by hand. With LiteLLM as the router and its Opik callback as the recorder, every call is logged the same way no matter which provider served it, and the comparison becomes one table.

## What you'll build

A small script that reads `data/vocab.json` (six words from "Veldish", an invented language, each with a short meaning) and asks two models to turn each word into a flashcard with four fields: the word, an example sentence, its English translation, and a mnemonic. The prompt is identical for both: `openai/gpt-4o-mini` and `anthropic/claude-haiku-4-5-20251001`, called through `litellm.completion`. Replies are parsed as JSON and checked for all four fields. The script prints a per-model summary (cards, valid cards, tokens, cost, mean latency), and a second script, `opik_report.py`, prints the same comparison rebuilt from what Opik stored.

Opik tracing is a single line: `litellm.callbacks = [OpikLogger()]`.

## See it in Opik

Open the `litellm-flashcard-router` project. After one run it holds 12 traces named `chat.completion`, one per model call, each with one `llm` span. Every trace is tagged with the model name (`gpt-4o-mini` or `claude-haiku-4-5-20251001`), the provider, and the vocabulary word, so you can filter the table to one model, or to one word across both models.

Look at the cost and duration columns of the traces table (or the Spans tab, which also shows the model). In the run behind this README:

| Model as stored in Opik | Calls | Tokens | Cost (USD) | Cost per call | Mean latency |
|---|---|---|---|---|---|
| `gpt-4o-mini-2024-07-18` | 6 | 1005 | 0.000372 | 0.000062 | 1.88s |
| `claude-haiku-4-5-20251001` | 6 | 1251 | 0.003951 | 0.000658 | 1.66s |

Haiku was about 10x more expensive for the same six cards (higher per-token price and about 25% more tokens) but slightly faster. Both models have a non-null estimated cost on every span, and both returned valid JSON for all six cards. Open any trace to read the full prompt and the card the model wrote, and the span's usage shows prompt and completion tokens separately.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and have an Opik you can reach (a local install works: `pip install opik && opik configure`).
2. `cp .env.example .env` and fill in `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` (a `.env` in any parent folder is also picked up).
3. Opik settings come from your normal Opik configuration. To override, set `OPIK_URL_OVERRIDE` (default local install: `http://localhost:5173/api/`) and `OPIK_WORKSPACE` (`default`). `OPIK_API_KEY` is only needed for authenticated deployments such as Opik Cloud.
4. `uv sync`
5. `uv run main.py` (about 30 seconds, well under one cent)
6. `uv run opik_report.py` to print the table from Opik's own records.
7. Tests, offline: `env -u OPENAI_API_KEY -u ANTHROPIC_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`

If you run the script several times, the report sums over all runs in the project; delete the old traces first for a one-run table.

## Poke around

- Add a third entry to `MODELS` in `main.py`, such as `gemini/gemini-2.0-flash`, and re-run. The report gains a row without any other change.
- Edit the prompt in `flashcards.py` to ask for a mnemonic of at most ten words and see how much of Haiku's extra cost is output length.
- In the traces table, filter by the tag `kestrabe` to compare the two models' cards for the same word side by side.
- Lower `max_tokens` to 60 and watch the "Valid" column in the printed table drop when replies get cut off mid-JSON.

## Gotchas we hit

**Traces show up in the wrong project.** The callback reads its project from Opik's configuration, falling back to `Default Project`, so without setup your traces land wherever your config points. Set it before the callback is created: `os.environ["OPIK_PROJECT_NAME"] = "litellm-flashcard-router"` (or `OpikLogger(project_name=...)`).

**The model name in Opik differs from the one you asked for.** You request `openai/gpt-4o-mini`, but the span's model is `gpt-4o-mini-2024-07-18`, the snapshot the API answered with. When grouping by model in your own queries, group on the stored name (as `opik_report.py` does) rather than on your `MODELS` strings.

**Cost is `None` in the local response.** `response._hidden_params.get("response_cost")` can be missing for a model LiteLLM doesn't price. The printed table treats that as 0 and `opik_report.py` counts such spans in a "Null cost" column, so a silent gap is visible. Here both models report cost.

## How it's put together

- `main.py` loads `.env`, pins the Opik project, installs `OpikLogger`, runs both models over the vocabulary, flushes, and prints the table.
- `flashcards.py` holds the prompt, JSON parsing and validation, the routed `make_card` call, and the summary table.
- `opik_report.py` queries Opik's `llm` spans and prints per-model calls, tokens, cost, and latency.
- `data/vocab.json` is the invented vocabulary list.
- `tests/test_flashcards.py` covers parsing, summaries, the stubbed model call (run with tracking disabled), and the report aggregation.

---

*built with Opik · inspired by Opik's examples and documentation*
