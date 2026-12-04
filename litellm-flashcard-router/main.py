"""Generate the same flashcards on two models and print a cost/latency table."""

import os

from dotenv import load_dotenv

# Load the nearest .env walking up to the repo root; never override real env vars.
load_dotenv(override=False)
# Some dev setups point Anthropic traffic at a local proxy; LiteLLM needs the real API.
os.environ.pop("ANTHROPIC_BASE_URL", None)
# Pin the Opik project before the callback is created, or traces land in your default project.
os.environ["OPIK_PROJECT_NAME"] = "litellm-flashcard-router"

import litellm  # noqa: E402
import opik  # noqa: E402
from litellm.integrations.opik.opik import OpikLogger  # noqa: E402

from flashcards import format_table, load_vocab, make_card, summarize  # noqa: E402

MODELS = ["openai/gpt-4o-mini", "anthropic/claude-haiku-4-5-20251001"]


def main() -> None:
    # OpikLogger logs every litellm.completion as its own trace with an llm span:
    # model, token usage and cost. Without it nothing reaches Opik.
    litellm.callbacks = [OpikLogger()]
    vocab = load_vocab()
    runs = []
    for model in MODELS:
        print(f"\n=== {model} ===")
        for entry in vocab:
            run = make_card(model, entry)
            runs.append(run)
            status = run.card["translation"] if run.card else "INVALID JSON"
            print(f"  {run.word:<10} [{run.latency_s:5.2f}s] {status[:70]}")
    print("\n" + format_table(summarize(runs)))
    # Callback sends are batched in the background; flush so short scripts don't exit first.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
