"""Test suite: does the incident list stay faithful to the radio transcript?

An LLM judge checks two assertions per transcript. A judge is itself noisy, so the
suite runs each item three times and requires two passes (an execution policy).
"""

import json
import os
from pathlib import Path

from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env", override=False)
load_dotenv(HERE.parent / ".env", override=False)
os.environ.pop("OPENAI_BASE_URL", None)

import opik  # noqa: E402
from logs import RADIO_LOGS  # noqa: E402
from pipeline import PROJECT, extract_incidents, process_log  # noqa: E402

SUITE_NAME = "ski-patrol-incident-suite"
AUDIO_DIR = HERE / "audio"

ASSERTIONS = [
    "Each incident's location is a place named in the transcript, and its severity "
    "(minor, moderate or critical) is the one dispatch gave that incident.",
    "resources_dispatched lists only resources that dispatch sent or alerted. A resource "
    "that was merely requested or offered must not appear, and an incident where nothing "
    "was sent has an empty list.",
]


def load_transcripts() -> list[dict]:
    """Transcripts come from the pipeline; synthesize and transcribe if main.py has not run."""
    records = []
    for log in RADIO_LOGS:
        cache = AUDIO_DIR / f"{log['id']}.json"
        if not cache.exists():
            result = process_log(log, AUDIO_DIR)
            cache.write_text(json.dumps(result, indent=2))
        records.append(json.loads(cache.read_text()))
    return records


def task(item: dict) -> dict:
    """Re-run extraction on one transcript; the judge reads this input and output."""
    transcript = item["transcript"]
    return {"input": {"transcript": transcript}, "output": {"incidents": extract_incidents(transcript)}}


if __name__ == "__main__":
    records = load_transcripts()
    client = opik.Opik(project_name=PROJECT)
    # A test suite holds the items plus judge assertions; each run becomes an experiment.
    suite = client.get_or_create_test_suite(
        name=SUITE_NAME,
        project_name=PROJECT,
        global_assertions=ASSERTIONS,
        # runs_per_item=3, pass_threshold=2: majority vote absorbs judge flakiness
        # while a consistent regression still fails the item.
        global_execution_policy={"runs_per_item": 3, "pass_threshold": 2},
    )
    known = {item["data"]["log"] for item in suite.get_items()}
    for rec in records:
        if rec["log"] not in known:
            suite.insert([{"data": {"log": rec["log"], "transcript": rec["transcript"]}}])

    result = opik.run_tests(test_suite=suite, task=task)
    print(f"\nPass rate: {result.pass_rate:.0%}")
    opik.flush_tracker()
