"""Generate the same flashcards on two models and print a cost/latency table."""

import os

from dotenv import load_dotenv

# Load the nearest .env walking up to the repo root; never override real env vars.
load_dotenv(override=False)
# Some dev setups point Anthropic traffic at a local proxy; LiteLLM needs the real API.
os.environ.pop("ANTHROPIC_BASE_URL", None)

from flashcards import format_table, load_vocab, make_card, summarize  # noqa: E402

MODELS = ["openai/gpt-4o-mini", "anthropic/claude-haiku-4-5-20251001"]


def main() -> None:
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


if __name__ == "__main__":
    main()
