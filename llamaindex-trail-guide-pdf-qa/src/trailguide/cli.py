"""CLI: `trailguide build | ask "<question>" | suite`."""

import argparse

import opik

from .indexing import build_index, enable_tracing
from .qa import ask, make_query_engine
from .suite import run_suite

DEMO_QUESTIONS = [
    "How hard is Larkspur Ridge Trail and how long does it take?",
    "Where can I fill up water on Cinder Notch Scramble?",
    "Can I camp in the backcountry in July, and what does it cost?",
]


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="trailguide")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("build", help="generate the PDFs and build the vector index")
    ask_p = sub.add_parser("ask", help="ask one question (no question = run the demo questions)")
    ask_p.add_argument("question", nargs="?")
    sub.add_parser("suite", help="run the section-level Opik test suite")
    args = parser.parse_args(argv)

    if args.cmd == "build":
        build_index()  # no tracing: index building is not part of what we observe
        print("Built index from the PDFs in data/pdfs.")
    elif args.cmd == "ask":
        enable_tracing()
        engine = make_query_engine()
        for q in ([args.question] if args.question else DEMO_QUESTIONS):
            print(f"Q: {q}\nA: {ask(engine, q)}\n")
    else:
        enable_tracing()
        result = run_suite(make_query_engine())
        print(f"Pass rate: {result.pass_rate:.0%} ({result.items_passed}/{result.items_total} items)")
        for item in result.item_results.values():
            first = item.test_results[0].test_case.task_output["input"]
            print(f"  [{'PASS' if item.passed else 'FAIL'}] {first['section']}")
            if not item.passed:
                for run in item.test_results:
                    for s in run.score_results:
                        if s.scoring_failed or s.value != 1:
                            print(f"      failed: {s.name} - {s.reason}")
        if result.experiment_url:
            print(f"View the run: {result.experiment_url}")
    # Traces are sent in the background; flush so short-lived CLI runs don't drop them.
    opik.flush_tracker()
