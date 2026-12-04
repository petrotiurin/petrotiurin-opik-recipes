"""Flashcard generation: prompt building, one routed model call, JSON parsing."""

import json
import time
from dataclasses import dataclass
from pathlib import Path

import litellm

VOCAB_PATH = Path(__file__).parent / "data" / "vocab.json"
FIELDS = ("word", "example_sentence", "translation", "mnemonic")

# Same prompt for every model: that is what makes the comparison fair.
PROMPT = """You are making a flashcard for learners of Veldish, an invented language.
Word: {word}
Meaning: {gloss}

Reply with JSON only, using exactly these keys:
"word", "example_sentence" (a Veldish sentence using the word),
"translation" (English translation of that sentence), "mnemonic" (a memory trick)."""


@dataclass
class CardRun:
    model: str
    word: str
    card: dict | None  # None when the reply was not valid flashcard JSON
    latency_s: float
    cost_usd: float | None
    tokens: int


def load_vocab(path: Path = VOCAB_PATH) -> list[dict]:
    return json.loads(path.read_text())


def build_prompt(entry: dict) -> str:
    return PROMPT.format(word=entry["word"], gloss=entry["gloss"])


def parse_card(text: str) -> dict | None:
    """Parse a model reply into a card; tolerate code fences, reject missing fields."""
    text = text.strip()
    if text.startswith("```"):
        text = text.strip("`").removeprefix("json").strip()
    try:
        card = json.loads(text)
    except json.JSONDecodeError:
        return None
    if not isinstance(card, dict) or not all(card.get(f) for f in FIELDS):
        return None
    return {f: str(card[f]) for f in FIELDS}


def make_card(model: str, entry: dict) -> CardRun:
    """Send one flashcard prompt to one model through LiteLLM."""
    start = time.perf_counter()
    response = litellm.completion(
        model=model,
        messages=[{"role": "user", "content": build_prompt(entry)}],
        max_tokens=400,
        # The opik metadata key is read by OpikLogger: tags make each trace filterable by
        # model and word in the Opik traces table.
        metadata={"opik": {"tags": [model.split("/")[-1], entry["word"]]}},
    )
    latency = time.perf_counter() - start
    return CardRun(
        model=model,
        word=entry["word"],
        card=parse_card(response.choices[0].message.content or ""),
        latency_s=latency,
        cost_usd=response._hidden_params.get("response_cost"),
        tokens=response.usage.total_tokens,
    )


def summarize(runs: list[CardRun]) -> dict[str, dict]:
    """Per-model totals: cards, valid cards, tokens, cost, mean latency."""
    out: dict[str, dict] = {}
    for r in runs:
        s = out.setdefault(
            r.model, {"cards": 0, "valid": 0, "tokens": 0, "cost": 0.0, "lat": []}
        )
        s["cards"] += 1
        s["valid"] += r.card is not None
        s["tokens"] += r.tokens
        s["cost"] += r.cost_usd or 0.0
        s["lat"].append(r.latency_s)
    for s in out.values():
        s["mean_latency"] = sum(s.pop("lat")) / s["cards"]
    return out


def format_table(summary: dict[str, dict]) -> str:
    head = f"{'Model':<36} {'Cards':>5} {'Valid':>5} {'Tokens':>7} {'Cost (USD)':>11} {'Mean latency':>13}"
    rows = [head, "-" * len(head)]
    for model, s in summary.items():
        rows.append(
            f"{model.split('/')[-1]:<36} {s['cards']:>5} {s['valid']:>5} {s['tokens']:>7} "
            f"{s['cost']:>11.6f} {s['mean_latency']:>12.2f}s"
        )
    return "\n".join(rows)
