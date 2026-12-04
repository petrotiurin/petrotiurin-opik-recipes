"""Offline tests: no provider keys, no Opik. Run with OPIK_TRACK_DISABLE=true."""

from types import SimpleNamespace

import pytest

from home_inspection import classifier
from home_inspection.data import CATEGORIES, FINDINGS
from home_inspection.metric import category_accuracy, is_valid_category, normalize


def stub_client(answer_for):
    """A fake OpenAI client whose reply is answer_for(user_note)."""

    def create(model, messages, temperature):
        text = answer_for(messages[-1]["content"])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=text))])

    return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))


@pytest.fixture
def fake_openai(monkeypatch):
    def install(answer_for):
        monkeypatch.setattr(classifier, "_client", stub_client(answer_for))

    return install


def test_dataset_is_well_formed():
    assert {label for _, label in FINDINGS} == set(CATEGORIES)
    assert len({note for note, _ in FINDINGS}) == len(FINDINGS)


def test_normalize_strips_case_and_punctuation():
    assert normalize('  "Roof." ') == "roof"
    assert normalize("**Plumbing**") == "plumbing"


def test_metric_is_strict_exact_match():
    item = {"label": "roof"}
    assert category_accuracy(item, "Roof.") == 1.0
    assert category_accuracy(item, "This note points to the roof area.") == 0.0
    assert is_valid_category("Electrical") and not is_valid_category("the roof")


def test_classify_works_with_tracking_disabled(fake_openai):
    # @opik.track and track_openai stay out of the way when tracking is off.
    fake_openai(lambda note: "roof")
    assert classifier.classify("Missing ridge cap") == "roof"


def test_evaluate_reports_accuracy_and_misses(fake_openai):
    labels = dict(FINDINGS)
    fake_openai(lambda note: labels[note] if "roof" not in labels[note] else "It is the roof area.")
    accuracy, misses = classifier.evaluate()
    n_roof = sum(1 for _, l in FINDINGS if l == "roof")
    assert accuracy == pytest.approx(1 - n_roof / len(FINDINGS))
    assert len(misses) == n_roof and misses[0][0] == "roof"
