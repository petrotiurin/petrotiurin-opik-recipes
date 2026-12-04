"""Offline tests: no provider keys, no Opik (run with OPIK_TRACK_DISABLE=true)."""

import datetime as dt

from pydantic_ai.models.test import TestModel

from calendar_events.agent import agent, extract_event
from calendar_events.cli import load_emails
from calendar_events.models import CalendarEvent, Email
from calendar_events.suite import EXPECTATIONS, GLOBAL_ASSERTIONS, build_items
from calendar_events.tracing import PROJECT_NAME, otlp_settings


def test_prompt_carries_sent_weekday():
    email = Email(id="x", sent=dt.date(2026, 3, 2), subject="hi", body="see you thurs")
    assert email.as_prompt().startswith("Sent: 2026-03-02 (Monday)")


def test_sample_emails_all_have_expectations():
    emails = load_emails()
    assert {e.id for e in emails} == set(EXPECTATIONS)
    assert all(len(v) >= 2 for v in EXPECTATIONS.values()) and GLOBAL_ASSERTIONS


def test_suite_items_keep_answers_out_of_data():
    for item in build_items(load_emails()):
        assert set(item["data"]) == {"email_id", "sent", "subject", "body"}
        assert item["assertions"]


def test_otlp_settings_local_has_no_auth_header():
    s = otlp_settings({"OPIK_URL_OVERRIDE": "http://localhost:5173/api/", "OPIK_WORKSPACE": "default"})
    assert s["OTEL_EXPORTER_OTLP_ENDPOINT"] == "http://localhost:5173/api/v1/private/otel"
    assert "Authorization" not in s["OTEL_EXPORTER_OTLP_HEADERS"]
    assert f"projectName={PROJECT_NAME}" in s["OTEL_EXPORTER_OTLP_HEADERS"]


def test_otlp_settings_adds_api_key_when_set():
    s = otlp_settings({"OPIK_API_KEY": "k"})
    assert s["OTEL_EXPORTER_OTLP_HEADERS"].startswith("Authorization=k,")


def test_traced_extract_event_runs_with_stub_model():
    # extract_event is @opik.track-decorated; with tracking disabled it is a plain call.
    out = {"title": "Sync", "date": "2026-03-05", "start_time": "14:00:00", "attendees": ["Ines"]}
    with agent.override(model=TestModel(custom_output_args=out)):
        result = extract_event(load_emails()[0])
    assert result["date"] == "2026-03-05"
    assert CalendarEvent(**result).attendees == ["Ines"]
