"""The typed record the agent must produce, and the email input format."""

import datetime as dt

from pydantic import BaseModel, Field


class CalendarEvent(BaseModel):
    """One calendar event pulled out of an email."""

    title: str = Field(description="Short event title")
    date: dt.date | None = Field(None, description="Calendar date of the event, null if the email gives none")
    start_time: dt.time | None = Field(None, description="Start time, local to the email, null if not stated")
    end_time: dt.time | None = Field(None, description="End time, null if neither stated nor given as a duration")
    location: str | None = Field(None, description="Room, address or video-call platform, null if not stated")
    attendees: list[str] = Field(default_factory=list, description="Names of people who will attend")


class Email(BaseModel):
    id: str
    sent: dt.date
    subject: str
    body: str

    def as_prompt(self) -> str:
        """Render the email for the model; the sent date anchors words like 'Thursday'."""
        return (
            f"Sent: {self.sent.isoformat()} ({self.sent.strftime('%A')})\n"
            f"Subject: {self.subject}\n\n{self.body}"
        )
