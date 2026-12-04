import json
from types import SimpleNamespace

import flashcards
from flashcards import CardRun, build_prompt, format_table, load_vocab, parse_card, summarize
from opik_report import aggregate, format_report

GOOD = {"word": "plimeta", "example_sentence": "Ka plimeta.", "translation": "A lucky pebble.", "mnemonic": "Plim, a pebble."}


def test_vocab_loads_and_prompt_contains_word_and_gloss():
    vocab = load_vocab()
    assert len(vocab) >= 5
    prompt = build_prompt(vocab[0])
    assert vocab[0]["word"] in prompt and vocab[0]["gloss"] in prompt


def test_parse_card_accepts_fenced_json_and_rejects_incomplete():
    assert parse_card("```json\n" + json.dumps(GOOD) + "\n```") == GOOD
    assert parse_card(json.dumps({"word": "x"})) is None
    assert parse_card("not json") is None


def test_summarize_and_table_treat_missing_cost_as_zero():
    runs = [
        CardRun("openai/m", "a", GOOD, 1.0, 0.001, 100),
        CardRun("openai/m", "b", None, 3.0, None, 50),
    ]
    s = summarize(runs)["openai/m"]
    assert (s["cards"], s["valid"], s["tokens"], s["cost"], s["mean_latency"]) == (2, 1, 150, 0.001, 2.0)
    assert "m " in format_table(summarize(runs))


def test_make_card_with_stubbed_litellm_and_tracking_disabled(monkeypatch):
    # make_card is plain code; with OPIK_TRACK_DISABLE=true nothing else is needed to call it.
    response = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(GOOD)))],
        usage=SimpleNamespace(total_tokens=42),
        _hidden_params={"response_cost": 0.0005},
    )
    monkeypatch.setattr(flashcards.litellm, "completion", lambda **kw: response)
    run = flashcards.make_card("openai/gpt-4o-mini", {"word": "plimeta", "gloss": "a pebble"})
    assert run.card == GOOD and run.tokens == 42 and run.cost_usd == 0.0005


def test_report_aggregate_counts_null_costs():
    spans = [
        {"model": "a", "cost": 0.002, "tokens": 10, "seconds": 1.0},
        {"model": "a", "cost": None, "tokens": 10, "seconds": 3.0},
    ]
    agg = aggregate(spans)
    assert agg["a"]["null_cost"] == 1 and agg["a"]["cost"] == 0.002
    assert "2.00s" in format_report(agg)
