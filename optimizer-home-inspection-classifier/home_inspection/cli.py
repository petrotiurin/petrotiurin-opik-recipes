"""Command line: `baseline` scores the starting prompt."""

import argparse

import opik

from home_inspection.classifier import BASELINE_SYSTEM, evaluate


def baseline() -> None:
    accuracy, misses = evaluate(BASELINE_SYSTEM)
    print(f"baseline accuracy: {accuracy:.3f}")
    for label, answer, note in misses[:8]:
        print(f"  want {label:<10} got {answer.strip()[:50]!r:<54} {note[:50]}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="inspect-classifier")
    parser.add_subparsers(dest="command", required=True).add_parser("baseline")
    args = parser.parse_args()
    {"baseline": baseline}[args.command]()
    # Traces are sent in the background; flush so none are lost when the process exits.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
