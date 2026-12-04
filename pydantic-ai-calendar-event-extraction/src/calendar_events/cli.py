"""Command line: `calendar-events extract` prints one event per sample email."""

import argparse
import json
from pathlib import Path

from dotenv import load_dotenv

from .agent import MODEL, extract_event
from .models import Email
from .suite import run_suite
from .tracing import PROJECT_NAME, flush, setup_tracing

EMAILS_PATH = Path(__file__).resolve().parents[2] / "data" / "emails.json"


def load_emails() -> list[Email]:
    return [Email(**e) for e in json.loads(EMAILS_PATH.read_text())]


def cmd_extract(args: argparse.Namespace) -> None:
    emails = [e for e in load_emails() if args.id in (None, e.id)]
    print(f"Extracting {len(emails)} emails with {MODEL}...\n")
    for email in emails:
        print(f"{email.id}: {email.subject}")
        print(f"  -> {extract_event(email)}\n")


def cmd_suite(args: argparse.Namespace) -> None:
    result = run_suite(load_emails())
    print(f"\nPass rate: {result.pass_rate:.0%} ({result.items_passed}/{result.items_total} emails)")
    for item_result in result.item_results.values():
        email = item_result.test_results[0].test_case.task_output["input"]
        print(f"  [{'PASS' if item_result.passed else 'FAIL'}] {email['email_id']}")
    print(f"\nExperiment: {result.experiment_name} ({result.experiment_url})")


def main() -> None:
    load_dotenv()  # walks up to find a repo-level .env; never overrides real env vars
    parser = argparse.ArgumentParser(prog="calendar-events")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("extract", help="extract an event from each sample email")
    p.add_argument("--id", help="only this email id")
    p.set_defaults(func=cmd_extract)
    sub.add_parser("suite", help="run the Opik test suite").set_defaults(func=cmd_suite)
    args = parser.parse_args()
    setup_tracing()  # must run before the first agent call so its spans reach Opik
    try:
        args.func(args)
    finally:
        flush()
        print(f"Traces: project '{PROJECT_NAME}' in Opik")
