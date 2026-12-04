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

from verifier import (build_program, compile_metric, load_claims,
                      make_examples, verdict_correct, load_almanac)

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


def accuracy(program: dspy.Module, rows: list[dict]) -> float:
    almanac = load_almanac()
    hits = sum(
        verdict_correct(row, program(almanac=almanac, claim=row["claim"]).verdict)
        for row in rows
    )
    return hits / len(rows)


def main() -> None:
    claims = load_claims()
    program = build_program()
    print(f"uncompiled: {accuracy(program, claims['test']):.0%} correct verdicts")

    optimizer = dspy.BootstrapFewShot(
        metric=compile_metric, max_bootstrapped_demos=6, max_labeled_demos=6,
        max_rounds=1,
    )
    compiled = optimizer.compile(program, trainset=make_examples(claims["train"]))
    print(f"compiled:   {accuracy(compiled, claims['test']):.0%} correct verdicts")
    # Traces are sent in the background; flush so none are lost at exit.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
