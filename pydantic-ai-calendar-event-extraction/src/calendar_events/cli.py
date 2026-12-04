"""Command line: `calendar-events extract` prints one event per sample email."""

import argparse
import json
from pathlib import Path

from dotenv import load_dotenv

from .agent import MODEL, extract_event
from .models import Email

EMAILS_PATH = Path(__file__).resolve().parents[2] / "data" / "emails.json"


def load_emails() -> list[Email]:
    return [Email(**e) for e in json.loads(EMAILS_PATH.read_text())]


def cmd_extract(args: argparse.Namespace) -> None:
    emails = [e for e in load_emails() if args.id in (None, e.id)]
    print(f"Extracting {len(emails)} emails with {MODEL}...\n")
    for email in emails:
        print(f"{email.id}: {email.subject}")
        print(f"  -> {extract_event(email)}\n")


def main() -> None:
    load_dotenv()  # walks up to find a repo-level .env; never overrides real env vars
    parser = argparse.ArgumentParser(prog="calendar-events")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("extract", help="extract an event from each sample email")
    p.add_argument("--id", help="only this email id")
    p.set_defaults(func=cmd_extract)
    args = parser.parse_args()
    args.func(args)
