"""Run both radio logs through the pipeline and print the incident lists."""

import os
from pathlib import Path

from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env", override=False)
load_dotenv(HERE.parent / ".env", override=False)
os.environ.pop("OPENAI_BASE_URL", None)

import json  # noqa: E402

import opik  # noqa: E402
from logs import RADIO_LOGS  # noqa: E402
from pipeline import process_log  # noqa: E402

AUDIO_DIR = HERE / "audio"


def main() -> None:
    for log in RADIO_LOGS:
        result = process_log(log, AUDIO_DIR)
        # Cache transcripts so evaluate.py can reuse them.
        (AUDIO_DIR / f"{log['id']}.json").write_text(json.dumps(result, indent=2))
        print(f"\n=== {result['log']} ===")
        for inc in result["incidents"]:
            print(f"[{inc['severity']:<8}] {inc['location']} -> {', '.join(inc['resources_dispatched']) or 'none'}")
    # Traces upload in the background; flush so none are lost when the script exits.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
