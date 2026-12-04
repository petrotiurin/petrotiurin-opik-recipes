"""The classifier: one chat completion per inspector note."""

import dotenv
import opik
from openai import OpenAI
from opik.integrations.openai import track_openai

from home_inspection import PROJECT_NAME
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
        # track_openai wraps the client: every completion becomes an llm span
        # with the prompt, answer, token usage and cost, in the pinned project.
        _client = track_openai(OpenAI(), project_name=PROJECT_NAME)
    return _client


# general span: groups the llm span under one named step in the trace tree
@opik.track(type="general", name="classify_finding")
def classify(note: str, system: str = BASELINE_SYSTEM) -> str:
    """Return the model's raw answer for one inspector note."""
    response = get_client().chat.completions.create(
        model=MODEL,
        temperature=0,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": note}],
    )
    return response.choices[0].message.content or ""


# One trace per evaluation pass: 41 classify_finding children, each with an llm span.
@opik.track(type="general", name="evaluate_prompt")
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
