"""Verify island-almanac claims with DSPy, before and after compilation."""

import os
import pathlib

# Keep the process on the public API even if a proxy override is inherited.
for var in ("OPENAI_BASE_URL", "OPENAI_API_BASE"):
    os.environ.pop(var, None)

import dotenv
import dspy

from verifier import (build_program, compile_metric, load_claims,
                      make_examples, verdict_correct, load_almanac)

# Secrets come from the nearest .env up the tree; already-set vars win.
dotenv.load_dotenv(pathlib.Path(__file__).parents[1] / ".env", override=False)
dotenv.load_dotenv(override=False)

MODEL = "openai/gpt-4o-mini"
dspy.configure(lm=dspy.LM(MODEL, cache=False))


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


if __name__ == "__main__":
    main()
