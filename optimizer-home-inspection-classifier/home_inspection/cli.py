"""Command line: `baseline`, `optimize` and `show-winner`."""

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
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("baseline", help="score the starting prompt")
    sub.add_parser("optimize", help="run the Agent Optimizer and save the winner")
    sub.add_parser("show-winner", help="print the score curve and the saved prompt")
    args = parser.parse_args()
    # Imported lazily so `baseline` doesn't load the optimizer.
    if args.command == "baseline":
        baseline()
    elif args.command == "optimize":
        from home_inspection.optimize import run

        run()
    else:
        from home_inspection.optimize import show_winner

        show_winner()
    # Traces are sent in the background; flush so none are lost when the process exits.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
