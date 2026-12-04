"""Section-level Opik test suite: one item per guide section, plain-English assertions."""

import opik

from opik.api_objects.dataset.execution_policy import ExecutionPolicy

from . import PROJECT_NAME
from .qa import answer_with_excerpts

# Each item targets one section of one PDF, so a failure points at a section.
SUITE_ITEMS = [
    {"section": "trail-difficulty 3. Cinder Notch Scramble",
     "question": "How hard is Cinder Notch Scramble and are dogs allowed?",
     "assertions": ["The answer says the trail is strenuous",
                    "The answer says dogs are not allowed"]},
    {"section": "trail-difficulty 1. Heron Falls Loop",
     "question": "Which trail is best for a stroller, and how long is it?",
     "assertions": ["The answer names Heron Falls Loop",
                    "The answer gives the length as 3.2 km"]},
    {"section": "permits-and-fees 2. Overnight Camping",
     "question": "How much is a backcountry camping permit and when are permits released?",
     "assertions": ["The answer states the permit costs $12 per person per night",
                    "The answer states permits are released on the 1st of each month at 8:00 a.m. Mountain Time"]},
    {"section": "permits-and-fees 3. Cinder Notch Summit Permit",
     "question": "Do I need a permit to scramble Cinder Notch?",
     "assertions": ["The answer says a free summit permit is required",
                    "The answer says permits are limited to 40 per day"]},
    {"section": "water-and-safety 1. Water Sources",
     "question": "Where can I get water on Larkspur Ridge Trail?",
     "assertions": ["The answer names Tamarack Creek at km 4.5",
                    "The answer says the water must be filtered or treated"]},
    {"section": "closures-and-seasons 1. Seasonal Closures",
     "question": "When is Larkspur Ridge Trail closed for the winter?",
     "assertions": ["The answer says it is closed from November 1 to May 31"]},
    {"section": "closures-and-seasons 2. Current Closures",
     "question": "Is anything currently closed on Larkspur Ridge Trail?",
     "assertions": ["The answer says the Tamarack Creek footbridge is closed until August 15"]},
]

GLOBAL_ASSERTIONS = [
    "Every specific number, date and fee in the answer appears in the retrieved excerpts, "
    "so the answer invents no details",
    "The answer addresses the question that was asked",
]


def build_suite(client: opik.Opik | None = None):
    """Create (or fetch) the test suite and insert the items; inserting is idempotent."""
    client = client or opik.Opik()
    # A test suite stores per-item plain-English assertions and shows up under the project's Test suites.
    suite = client.get_or_create_test_suite(
        name=PROJECT_NAME, project_name=PROJECT_NAME, global_assertions=GLOBAL_ASSERTIONS,
        # Judge flakiness: each item runs 3 times and passes if at least 2 runs pass.
        global_execution_policy=ExecutionPolicy(runs_per_item=3, pass_threshold=2),
    )
    suite.insert([
        {"data": {"section": i["section"], "question": i["question"]}, "assertions": i["assertions"]}
        for i in SUITE_ITEMS
    ])
    return suite


def run_suite(engine, client: opik.Opik | None = None):
    suite = build_suite(client)

    def task(item: dict) -> dict:
        return {"input": item, "output": answer_with_excerpts(engine, item["question"])}

    # run_tests executes the task per item, has an LLM judge score each assertion,
    # and records an experiment with a pass rate. Default judge model: no override.
    return opik.run_tests(test_suite=suite, task=task, worker_threads=3, generate_report=False)
