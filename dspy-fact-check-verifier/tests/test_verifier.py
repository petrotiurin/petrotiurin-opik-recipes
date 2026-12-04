import os
import pathlib
import sys

os.environ.setdefault("OPIK_TRACK_DISABLE", "true")
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

import dspy
from dspy.utils.dummies import DummyLM

import verifier
from verifier import (compile_metric, item_assertions, load_almanac,
                      load_claims, make_examples, parse_verdict,
                      verdict_correct)


def test_parse_verdict_accepts_house_format_only():
    assert parse_verdict("SUPPORTED | passage: GEO-1") == ("SUPPORTED", "GEO-1")
    assert parse_verdict("NOT ENOUGH INFO | passage: none") == (
        "NOT ENOUGH INFO", "none")
    assert parse_verdict("The claim is supported by GEO-1.") is None
    assert parse_verdict("SUPPORTED | passage: GEO-1 because...") is None


def test_verdict_correct_checks_label_and_passage():
    gold = {"label": "REFUTED", "passage": "GEO-2"}
    assert verdict_correct(gold, "REFUTED | passage: GEO-2")
    assert not verdict_correct(gold, "REFUTED | passage: GEO-1")
    assert not verdict_correct(gold, "SUPPORTED | passage: GEO-2")


def test_data_is_consistent():
    almanac = load_almanac()
    claims = load_claims()
    for row in claims["train"] + claims["test"]:
        assert row["label"] in verifier.LABELS
        assert (row["passage"] == "none") == (row["label"] == "NOT ENOUGH INFO")
        if row["passage"] != "none":
            assert f"[{row['passage']}]" in almanac
    train = {r["claim"] for r in claims["train"]}
    assert not train & {r["claim"] for r in claims["test"]}


def test_item_assertions_mention_gold():
    text = item_assertions({"label": "SUPPORTED", "passage": "HIST-1"})[0]
    assert "SUPPORTED" in text and "HIST-1" in text
    assert "none" in item_assertions({"label": "NOT ENOUGH INFO", "passage": "none"})[0]


def test_traced_task_runs_with_tracking_disabled():
    # main configures OpikCallback on import; with tracking disabled it must
    # not interfere with a task running against a stub LM.
    import main
    lm = DummyLM([{"plan": "matches GEO-1", "verdict": "SUPPORTED | passage: GEO-1"}])
    with dspy.context(lm=lm):
        out = main.make_task(verifier.build_program())({"claim": "x"})
    assert out["output"] == "SUPPORTED | passage: GEO-1"
    example = make_examples([{"claim": "x", "label": "SUPPORTED", "passage": "GEO-1"}])[0]
    assert compile_metric(example, dspy.Prediction(verdict=out["output"]))
