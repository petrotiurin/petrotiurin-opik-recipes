"""The classifier: one chat completion per inspector note."""

import dotenv
from openai import OpenAI

from home_inspection.data import FINDINGS
from home_inspection.metric import category_accuracy

# Secrets come from a .env found by walking up; real env vars win.
dotenv.load_dotenv(dotenv.find_dotenv(usecwd=True), override=False)

MODEL = "gpt-4o-mini"

# A first draft with the right answer format but a wrong convention: the firm's
# labels follow the root cause, but this prompt files visible finish damage as cosmetic.
BASELINE_SYSTEM = """\
You assist a home-inspection firm. Read the inspector's note and reply with
one lowercase word naming the house system it belongs to: roof, plumbing,
electrical, structural, or cosmetic. Anything that shows up as a surface
finish problem (stains, bubbling or peeling paint, cracks in finishes) is
cosmetic, because that is what the client sees first."""

_client: OpenAI | None = None


def get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI()
    return _client


def classify(note: str, system: str = BASELINE_SYSTEM) -> str:
    """Return the model's raw answer for one inspector note."""
    response = get_client().chat.completions.create(
        model=MODEL,
        temperature=0,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": note}],
    )
    return response.choices[0].message.content or ""


def evaluate(system: str = BASELINE_SYSTEM) -> tuple[float, list[tuple[str, str, str]]]:
    """Score a system prompt on every finding; return accuracy and (label, answer, note) misses."""
    misses, hits = [], 0.0
    for note, label in FINDINGS:
        answer = classify(note, system)
        score = category_accuracy({"label": label}, answer)
        hits += score
        if not score:
            misses.append((label, answer, note))
    return hits / len(FINDINGS), misses
