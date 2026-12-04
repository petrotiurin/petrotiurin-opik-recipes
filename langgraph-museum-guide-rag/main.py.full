"""Ask the museum guide a few questions, then score it in two Opik experiments."""

import pathlib

import dotenv

# Keys live in the repo-root .env or a local .env; already-set variables win.
dotenv.load_dotenv(pathlib.Path(__file__).parents[1] / ".env", override=False)
dotenv.load_dotenv(override=False)

import opik

from evals import run_all
from guide import PROJECT_NAME, make_app

QUESTIONS = [
    "When does the museum close on Thursdays, and is there a late opening?",
    "Can I get a wheelchair into the Navigator's Study?",
    "How much is the Lantern keeper's tour and can my 6-year-old come?",
    "Is there a gift voucher I can buy for a friend?",  # not in the guide
]


def main() -> None:
    app = make_app()
    for question in QUESTIONS:
        result = app.invoke({"question": question})
        print(f"Q: {question}\nA: {result['answer']}\n")
    run_all()
    # Traces and experiment results are sent in the background; flush before the process exits.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
