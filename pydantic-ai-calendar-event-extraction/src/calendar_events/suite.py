"""An Opik test suite that checks extractions for invented values."""

from typing import Any

import opik

from .agent import MODEL, extract_event
from .models import Email
from .tracing import PROJECT_NAME

SUITE_NAME = PROJECT_NAME

# Rules every extraction must obey, judged by an LLM in plain language.
GLOBAL_ASSERTIONS = [
    "Every non-null value in the event (title, date, times, location, attendees) is stated in the "
    "email or directly derivable from it, including relative dates resolved against the Sent date",
    "No value is invented: a date, time, location or attendee the email never mentions is null or absent",
    "Attendees are real people named in the email, not rooms, companies or the sender's sign-off alone",
]

# Per-email expectations live in the assertions only: if they sat in `data`,
# the judge could read the answers instead of checking the output.
EXPECTATIONS: dict[str, list[str]] = {
    "roadmap-sync": [
        "The date is 2026-03-05 (the Thursday after the Monday 2026-03-02 send date), from 14:00 to 15:30",
        "The location is Kestrel room 4B and the attendees are Odile, Ines and Bao, not Colm",
    ],
    "dinner": [
        "The date is 2026-03-07 and the start time is about 19:00 at Ostara on Elm St",
        "The end time is null because the email gives no duration or end",
    ],
    "webinar": [
        "The date is 2026-03-13, from 10:00 to 11:00, and the location is Zoom",
        "The attendee list is empty: the speaker Wren Adeyemi presents the session, and the email names no attendees",
    ],
    "offsite": [
        "The date is 2026-04-14 at Lakeside Lodge, with no start or end time because it is all day",
        "The attendees are Priyanka, Tomasz and Greer; Siobhan is not confirmed so she is not included",
    ],
    "maybe-lunch": [
        "The date is null and the start time is null because no day or time was agreed",
        "The location is null because the noodle place is only a suggestion with no name",
    ],
    "dentist": [
        "The date is 2026-03-17 and the start time is 09:15 at Harbour Dental",
        "The end time is 09:55 (09:15 plus the 40-minute appointment)",
    ],
}


def to_data(email: Email) -> dict[str, Any]:
    # `id` is reserved for the dataset item id (a data key named `id` raises
    # "multiple values for keyword argument 'id'"), so the email id is `email_id`.
    data = email.model_dump(mode="json")
    data["email_id"] = data.pop("id")
    return data


def build_items(emails: list[Email]) -> list[dict[str, Any]]:
    return [
        {"data": to_data(e), "assertions": EXPECTATIONS[e.id], "description": e.subject}
        for e in emails
    ]


def run_suite(emails: list[Email]):
    client = opik.Opik()
    # A test suite stores items plus plain-language assertions; Opik's LLM judge
    # grades each run against them, so there is no scoring code to write.
    suite = client.get_or_create_test_suite(
        name=SUITE_NAME,
        project_name=PROJECT_NAME,
        global_assertions=GLOBAL_ASSERTIONS,
        # Judging and extraction are both noisy: run each item 3 times and
        # require 2 passes, so one unlucky run doesn't flip the verdict.
        global_execution_policy={"runs_per_item": 3, "pass_threshold": 2},
    )
    suite.insert(build_items(emails))  # identical items are deduplicated on re-runs

    def task(item: dict[str, Any]) -> dict[str, Any]:
        return {"input": item, "output": extract_event(Email(**{**item, "id": item["email_id"]}))}

    # run_tests creates an experiment: one row per email with pass/fail and the
    # judge's reasons, linked to the traces created by extract_event.
    result = opik.run_tests(
        test_suite=suite,
        task=task,
        experiment_name=f"{MODEL.split(':')[-1]}-baseline",
        worker_threads=4,
        generate_report=False,
    )
    client.flush()
    return result
