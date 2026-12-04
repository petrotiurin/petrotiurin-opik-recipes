"""The claim verifier: almanac loading, DSPy signature, house format, metric."""

import json
import pathlib
import re

import dspy

DATA = pathlib.Path(__file__).parent / "data"
LABELS = ("SUPPORTED", "REFUTED", "NOT ENOUGH INFO")

# House verdict format: "<LABEL> | passage: <ID>", with "none" for NOT ENOUGH INFO.
VERDICT = re.compile(
    r"^(SUPPORTED|REFUTED|NOT ENOUGH INFO) \| passage: ([A-Z]+-\d+|none)$"
)


def load_almanac() -> str:
    return (DATA / "almanac.txt").read_text()


def load_claims() -> dict[str, list[dict]]:
    return json.loads((DATA / "claims.json").read_text())


class VerifyClaim(dspy.Signature):
    """Label the claim SUPPORTED, REFUTED or NOT ENOUGH INFO using the almanac."""

    almanac: str = dspy.InputField(desc="the island almanac, passages tagged [ID]")
    claim: str = dspy.InputField()
    verdict: str = dspy.OutputField()


# The signature never mentions the house format: the raw program improvises,
# and only compiled demos can teach it the "LABEL | passage: ID" shape.
def build_program() -> dspy.Module:
    return dspy.ChainOfThought(VerifyClaim)


def parse_verdict(text: str) -> tuple[str, str] | None:
    """Return (label, passage id) if text is exactly in house format."""
    match = VERDICT.match(text.strip())
    return (match.group(1), match.group(2)) if match else None


def verdict_correct(gold: dict, text: str) -> bool:
    """True if the verdict is in house format with the gold label and passage."""
    parsed = parse_verdict(text)
    return parsed == (gold["label"], gold["passage"])


def make_examples(rows: list[dict]) -> list[dspy.Example]:
    almanac = load_almanac()
    return [
        dspy.Example(
            almanac=almanac,
            claim=row["claim"],
            verdict=f"{row['label']} | passage: {row['passage']}",
            label=row["label"],
            passage=row["passage"],
        ).with_inputs("almanac", "claim")
        for row in rows
    ]


def compile_metric(example: dspy.Example, prediction, trace=None) -> bool:
    """Programmatic compile-time metric: no judge tokens are spent."""
    return verdict_correct(
        {"label": example.label, "passage": example.passage}, prediction.verdict
    )
