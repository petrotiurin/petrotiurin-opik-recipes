"""The Pydantic AI agent that extracts a CalendarEvent from one email."""

from typing import Any

import opik
from pydantic_ai import Agent

from .models import CalendarEvent, Email
from .tracing import PROJECT_NAME

MODEL = "openai:gpt-4o-mini"

agent = Agent(
    MODEL,
    output_type=CalendarEvent,
    defer_model_check=True,  # no API key needed at import time, so offline tests work
    system_prompt=(
        "You extract one calendar event from a messy email. Resolve relative "
        "dates ('Thursday', 'next week') against the Sent date in the header. "
        "Fill in only what the email says; if a field is not stated, leave it "
        "null (or an empty list for attendees). Never guess or invent values."
    ),
)


# track makes this the trace root: the email is the trace input, the event its output.
# Pydantic AI's own spans (via OTel) nest underneath it.
@opik.track(project_name=PROJECT_NAME, name="extract_event")
def extract_event(email: Email) -> dict[str, Any]:
    """Extract one event: email in, JSON-ready record out."""
    result = agent.run_sync(email.as_prompt())
    return result.output.model_dump(mode="json")
