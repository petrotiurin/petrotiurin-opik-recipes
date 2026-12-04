# optimizer-home-inspection-classifier

**An inspector's note goes in, a house system comes out, and Opik's Agent Optimizer fixes the prompt that gets it wrong.**

![python](https://img.shields.io/badge/python-3.12+-blue) ![opik](https://img.shields.io/badge/opik-2.2.103-orange) ![opik-optimizer](https://img.shields.io/badge/opik--optimizer-3.2.0-orange)

Home inspectors write terse notes: "Brown stain on the upstairs ceiling directly below a rusted vent boot." A reviewer then files each note under one system: roof, plumbing, electrical, structural or cosmetic. This firm files by root cause (the stain above is a roof problem), but the prompt someone wrote on day one says to file by what the client sees first, so every stain and every peeling patch lands in "cosmetic". The prompt looks fine when you skim a few outputs. Only a score over a labeled set shows how often it is wrong, and only a recorded search shows whether a rewrite really helps.

## What you'll build

A small package, `home_inspection`, driven by a three-command CLI:

- `baseline` scores the starting prompt on 41 fictional notes (exact-match accuracy, gpt-4o-mini) and prints the misses.
- `optimize` hands the same prompt, dataset and metric to `MetaPromptOptimizer` with a budget of 5 trials, then saves the winner next to the baseline in the Opik prompt library.
- `show-winner` reads the run back from Opik: an ASCII score curve across trials and the prompt now at the head of the library entry.

## See it in Opik

Open the project `optimizer-home-inspection-classifier`.

- **Optimization runs** (project sidebar): one completed run on the dataset `optimizer-home-inspection-findings`, with 6 trials plotted as a score curve: 0.756 for the baseline, then 0.732, 0.878, 0.756, 0.878 and 0.854. Click a trial to read the exact prompt it evaluated and the per-note results. The bad trials are as instructive as the winner.
- **Prompts**: `home-inspection-classifier` has 2 versions. The older is the baseline; the newer is the winner (0.878, 36 of 41 right). It keeps the one-word format and narrows the cosmetic rule to "surface problems like stains or peeling finishes". Compare the two side by side to see what the optimizer changed; five notes are still misfiled.
- **Traces**: 248 traces, essentially one per classified note (6 evaluation passes of 41 notes). Each has an `llm` span on `gpt-4o-mini-2024-07-18` with token usage and cost filled in.
- **Datasets**: `optimizer-home-inspection-findings`, 41 items.

`uv run inspect-classifier show-winner` prints the same curve in the terminal:

```
   0  0.756  ##############################
   1  0.732  #############################
   2  0.878  ###################################
   ...
```

Your numbers will differ somewhat: the optimizer samples candidate prompts from a model, so no two runs take the same path.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/), then `cd optimizer-home-inspection-classifier`.
2. `cp .env.example .env` and set `OPENAI_API_KEY`. Opik defaults to a local install (`http://localhost:5173/api/`, workspace `default`). To point elsewhere set `OPIK_URL_OVERRIDE` and `OPIK_WORKSPACE`; `OPIK_API_KEY` is only needed for authenticated deployments such as Opik Cloud.
3. `uv sync`
4. `uv run inspect-classifier baseline` — 41 calls, scores the starting prompt and lists misses (traced as a single `evaluate_prompt` trace).
5. `uv run inspect-classifier optimize` — the real run. It costs a few cents of gpt-4o-mini.
6. `uv run inspect-classifier show-winner` — the score curve, the project-pinned run link and the saved prompt.
7. Tests: `env -u OPENAI_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`

## Poke around

- Change `MAX_TRIALS` in `home_inspection/optimize.py` to 3 and see how much of the gain survives.
- Rewrite the last sentence of `BASELINE_SYSTEM` in `classifier.py` to say "classify by root cause" and re-run `baseline`, to see how much of the gap a hand edit closes.
- Add notes for a sixth category to `data.py` and extend `CATEGORIES`; watch which trial notices.
- Loosen `normalize` in `metric.py` and check whether the optimizer still keeps the one-word format.

## Gotchas we hit

**`get_chat_prompt` returns `None` for a prompt you just saved.** Prompts saved with `create_chat_prompt(..., project_name=...)` belong to that project, and the lookup only finds them when you pass it too: `client.get_chat_prompt(name, project_name=PROJECT_NAME)`.

**Every candidate scores 0.000 and the run ends with "no improvement".** The first baseline never fixed an answer format, so the model replied in sentences ("This note points to the roof area...") and exact match failed everywhere. The optimizer's rephrasings kept failing for the same reason and gave it nothing to climb. Put the answer format in the baseline (here "one lowercase word") and let the weakness be something the optimizer can see in per-note failures.

**`ValueError: 'latest' is not valid SemVer string` while the dataset uploads.** Some self-hosted backends report their version as `latest`, so the SDK cannot check it for parallel uploads. It logs the traceback, falls back to a sequential upload, and carries on; the dataset is complete.

**`total llm cost: unavailable` in the optimizer summary.** `result.llm_cost_total` is empty here. Cost still exists in Opik: open the project's Traces tab and read the Cost column of the `llm` spans.

## How it's put together

- `home_inspection/__init__.py` — project name, set in `OPIK_PROJECT_NAME` before opik is imported.
- `home_inspection/data.py` — 41 labeled notes and the category list.
- `home_inspection/metric.py` — exact-match scoring and answer normalisation.
- `home_inspection/classifier.py` — the baseline prompt, `classify` and `evaluate`, traced with `track_openai` and `@opik.track`.
- `home_inspection/optimize.py` — dataset, optimizer run, prompt-library save, and the score curve reader.
- `home_inspection/cli.py` — `baseline`, `optimize`, `show-winner`.
- `tests/test_classifier.py` — offline tests with a stubbed OpenAI client, including a traced call with tracking disabled.

*built with Opik · inspired by Opik's examples and documentation*
