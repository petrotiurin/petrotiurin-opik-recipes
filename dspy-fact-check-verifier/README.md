<div align="center">

# dspy-fact-check-verifier

**A claim checker that learns its answer format from examples, and an Opik test suite that proves it.**

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![DSPy](https://img.shields.io/badge/DSPy-3.x-8B0000?style=flat)
![Opik](https://img.shields.io/badge/Opik-2.4.7-2f54eb?style=flat)

</div>

Fact-checking pipelines need verdicts that downstream code can read: a label and a pointer to the evidence, in one fixed shape. Getting a language model to emit that shape usually means a prompt-writing session, and afterwards nobody can say whether the prompt really changed the outcome. DSPy takes a different route: you write a signature and a metric, an optimizer picks few-shot demos, and the "better prompt" is a set of worked examples. This project makes that claim checkable. The same Opik test suite grades the program before and after compilation, and the traces show exactly which demos made the difference.

## What you'll build

A `dspy.ChainOfThought` program on `gpt-4o-mini` that reads a short almanac of a made-up island, Tessaly Isle (ten tagged passages such as `[GEO-1]`, `[ECON-2]`), and judges one-sentence claims. The signature only says to label the claim SUPPORTED, REFUTED or NOT ENOUGH INFO. The team's verdict shape, `REFUTED | passage: GEO-2` (or `NOT ENOUGH INFO | passage: none`), is never written down anywhere in the instructions.

The script then:

1. creates an Opik test suite of nine held-out claims, with a global format assertion and a per-claim assertion for the gold label and cited passage;
2. runs the suite on the raw program (`uncompiled` experiment);
3. compiles with `dspy.BootstrapFewShot` on nine labelled training claims, using a plain regex metric, so compilation costs no judge tokens;
4. runs the identical suite on the compiled program (`compiled` experiment).

## See it in Opik

Open the **dspy-fact-check-verifier** project. In the sidebar, the test suite of the same name lists two experiments. `uncompiled` shows a 0% pass rate (0 of 9 items) and `compiled` shows 100% (9 of 9). The suite runs each item three times and an item passes with 2 of 3, so the 27 runs per experiment are visible per assertion. In the uncompiled run, the raw program usually answers with just the label, for example `SUPPORTED`, which has the right idea and no citation, so every format and passage assertion fails. The compiled run returns lines like `REFUTED | passage: GEO-2` for all nine claims.

Next, open the **Traces** tab. The project holds 62 traces from one run: 54 `evaluation_task` traces (9 claims x 3 runs x 2 experiments) and 8 `ChainOfThought` traces, which are the teacher attempts BootstrapFewShot made while compiling (6 became demos). Click a trace to see the span tree: `ChainOfThought` > `Predict` > `LM: openai - gpt-4o-mini`, with token counts and cost on the LM span. Compare the LM span input of an uncompiled trace with a compiled one: the compiled prompt carries six worked demos, each with reasoning and a house-format verdict. The judge calls (`gpt-5-nano`) appear as `completion` spans in the evaluation traces. The trace view also renders the DSPy module graph, thanks to `log_graph=True`.

One full run takes about 100 seconds and costs a few cents.

## Run it yourself

1. `cd dspy-fact-check-verifier && cp .env.example .env` and set `OPENAI_API_KEY`.
2. Point the Opik SDK at your instance: run `opik configure`, or export `OPIK_URL_OVERRIDE` (a default local install is `http://localhost:5173/api/`) and `OPIK_WORKSPACE` (`default`). `OPIK_API_KEY` is only needed for authenticated deployments such as Opik Cloud.
3. `uv sync`
4. `uv run main.py`
5. Open the `dspy-fact-check-verifier` project in Opik and look at the suite's two experiments and the traces.

The test suite's LLM judge uses the OpenAI provider configured in your Opik workspace settings.

Offline tests (no keys, no Opik traffic): `OPIK_TRACK_DISABLE=true uv run pytest`.

## Poke around

- Delete `"NOT ENOUGH INFO"` from the signature docstring in `verifier.py` and recompile. See whether the optimizer can still teach the third label from examples alone.
- Set `max_bootstrapped_demos=2` and compare experiments: how many demos does the format need?
- Reorder the `train` rows in `data/claims.json` so the NOT ENOUGH INFO claims come last, and read the Gotchas below before you are surprised.
- Add a tricky claim that is partly true (two facts, one wrong) to the test set and see which assertion the program trips over.

## Gotchas we hit

**Compiled accuracy stuck at 67%, with verdicts like `UNVERIFIED` or `NOT COVERED`.** BootstrapFewShot visits the trainset in order and stops as soon as it has `max_bootstrapped_demos` passing attempts. With the training claims sorted by label, the six demos were all SUPPORTED or REFUTED and the model never saw how to write the third label. Fix: interleave the labels in `data/claims.json` (the shipped file alternates SUPPORTED, REFUTED, NOT ENOUGH INFO) or shuffle before compiling.

**The raw program scores 0% even though it often knows the right answer.** The suite checks format and citation, which the signature never mentions, so label-only answers like `SUPPORTED` fail. This is the point of the exercise, but it also means a low "before" number says nothing about accuracy. Keep format assertions and fact assertions separate when you want to tell them apart.

**A single judge run can flip an item.** An LLM judge grades each assertion, so a single run can disagree with the others. Fix: give the suite an execution policy, as `main.py` does: `global_execution_policy={"runs_per_item": 3, "pass_threshold": 2}`.

## How it's put together

- `main.py`: configures Opik and `OpikCallback`, builds the test suite, runs it before and after compilation, flushes.
- `verifier.py`: almanac and claim loading, the `VerifyClaim` signature, the verdict format regex, the compile-time metric and the suite's assertions.
- `data/almanac.txt`: the fictional island almanac with ten tagged passages.
- `data/claims.json`: nine training claims and nine held-out test claims with gold labels and passages.
- `tests/test_verifier.py`: offline tests for the parser, metric, data consistency, assertions and a stub-LM run of the traced task with tracking disabled.
- `pyproject.toml`, `.env.example`, `.gitignore`: uv project, env template, ignores.

*built with Opik · inspired by Opik's examples and documentation*
