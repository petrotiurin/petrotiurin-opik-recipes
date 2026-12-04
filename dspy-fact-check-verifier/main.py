"""Verify island-almanac claims with DSPy, before and after compilation."""

import os
import pathlib

PROJECT_NAME = "dspy-fact-check-verifier"
# Set before opik is imported so every trace lands in this project.
os.environ["OPIK_PROJECT_NAME"] = PROJECT_NAME

# Keep the process on the public API even if a proxy override is inherited.
for var in ("OPENAI_BASE_URL", "OPENAI_API_BASE"):
    os.environ.pop(var, None)

import dotenv
import dspy
import opik
from opik.integrations.dspy.callback import OpikCallback

from verifier import (build_program, compile_metric, item_assertions,
                      load_almanac, load_claims, make_examples,
                      GLOBAL_ASSERTIONS)

# Secrets come from the nearest .env up the tree; already-set vars win.
dotenv.load_dotenv(pathlib.Path(__file__).parents[1] / ".env", override=False)
dotenv.load_dotenv(override=False)

MODEL = "openai/gpt-4o-mini"
# OpikCallback turns each DSPy call into a trace: ChainOfThought, Predict and
# the LM call nest as spans (llm span with tokens and cost); log_graph=True
# also logs the module graph shown in the trace view.
dspy.configure(
    lm=dspy.LM(MODEL, cache=False),
    callbacks=[OpikCallback(project_name=PROJECT_NAME, log_graph=True)],
)


def make_task(program: dspy.Module):
    """Wrap a DSPy program as a run_tests task."""
    almanac = load_almanac()

    def task(item: dict) -> dict:
        prediction = program(almanac=almanac, claim=item["claim"])
        return {"input": {"claim": item["claim"]}, "output": prediction.verdict}

    return task


def run_suite(suite, program, name: str, compiled: bool):
    # run_tests runs the task per item, then an LLM judge checks every
    # assertion; this creates one experiment per call, listed under the suite.
    return opik.run_tests(
        test_suite=suite,
        task=make_task(program),
        experiment_name=name,
        experiment_config={"program": "ChainOfThought(VerifyClaim)",
                           "compiled": compiled, "model": MODEL},
        worker_threads=4,
        generate_report=False,
    )


def main() -> None:
    claims = load_claims()
    client = opik.Opik()

    # The suite holds the quality bar: global assertions apply to every item,
    # item assertions pin the gold label and passage. runs_per_item=3 with
    # pass_threshold=2 absorbs judge flakiness (an item passes on 2 of 3 runs).
    suite = client.get_or_create_test_suite(
        name=PROJECT_NAME,
        project_name=PROJECT_NAME,
        global_assertions=GLOBAL_ASSERTIONS,
        global_execution_policy={"runs_per_item": 3, "pass_threshold": 2},
    )
    suite.insert([
        {"data": {"claim": row["claim"]}, "assertions": item_assertions(row)}
        for row in claims["test"]
    ])

    program = build_program()
    print("Running the suite against the uncompiled program...")
    before = run_suite(suite, program, "uncompiled", compiled=False)

    print("Compiling with BootstrapFewShot...")
    optimizer = dspy.BootstrapFewShot(
        metric=compile_metric, max_bootstrapped_demos=6, max_labeled_demos=6,
        max_rounds=1,
    )
    compiled = optimizer.compile(program, trainset=make_examples(claims["train"]))

    print("Running the same suite against the compiled program...")
    after = run_suite(suite, compiled, "compiled", compiled=True)

    for name, result in [("uncompiled", before), ("compiled  ", after)]:
        print(f"{name}: {result.pass_rate:.0%} pass rate "
              f"({result.items_passed}/{result.items_total} items passed)")
    if after.experiment_url:
        print(f"View the runs: {after.experiment_url}")

    # Traces and experiment items are sent in the background; flush so none
    # are lost at exit.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
