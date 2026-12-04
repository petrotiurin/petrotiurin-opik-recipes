"""Radio log -> audio (TTS) -> transcript (speech-to-text) -> structured incident list."""

import json
from pathlib import Path

from openai import OpenAI

TTS_MODEL = "gpt-4o-mini-tts"
TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe"
EXTRACT_MODEL = "gpt-4o-mini"
SEVERITIES = ("minor", "moderate", "critical")

EXTRACT_PROMPT = """\
You turn a transcript of ski-patrol radio traffic into an incident list.
The transcript has no speaker labels. Reply with JSON only, in this shape:

{"incidents": [{"location": "where on the mountain", "severity": "minor|moderate|critical", "resources_dispatched": ["each resource sent"]}]}

Rules:
- One entry per distinct incident. Location is the place named on the radio.
- Severity is exactly one of minor, moderate, critical, as judged by dispatch.
- Only list resources dispatch actually sent or alerted (toboggan, snowmobile,
  helicopter, clinic, dog team, patrol units...). Do not list resources that
  were only requested and never confirmed, and use an empty list if none.
"""

client = OpenAI()


def synthesize_audio(turns: list[tuple[str, str, str]], path: Path) -> int:
    """One TTS call per radio turn (a different voice per speaker), joined into one MP3."""
    audio = b""
    for _speaker, voice, text in turns:
        audio += client.audio.speech.create(
            model=TTS_MODEL, voice=voice, input=text, response_format="mp3"
        ).content
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(audio)
    return len(audio)


def transcribe(path: Path) -> str:
    with path.open("rb") as f:
        return client.audio.transcriptions.create(
            model=TRANSCRIBE_MODEL, file=f, response_format="text"
        )


def parse_incidents(raw: str) -> list[dict]:
    """Parse the model's JSON and normalise each incident; drop malformed ones."""
    incidents = []
    for item in json.loads(raw).get("incidents", []):
        severity = str(item.get("severity", "")).lower().strip()
        location = str(item.get("location", "")).strip()
        if severity not in SEVERITIES or not location:
            continue
        resources = [str(r).strip() for r in item.get("resources_dispatched") or [] if str(r).strip()]
        incidents.append(
            {"location": location, "severity": severity, "resources_dispatched": resources}
        )
    return incidents


def extract_incidents(transcript: str) -> list[dict]:
    response = client.chat.completions.create(
        model=EXTRACT_MODEL,
        messages=[
            {"role": "system", "content": EXTRACT_PROMPT},
            {"role": "user", "content": transcript},
        ],
        response_format={"type": "json_object"},
    )
    return parse_incidents(response.choices[0].message.content)


def process_log(log: dict, audio_dir: Path) -> dict:
    audio_path = audio_dir / f"{log['id']}.mp3"
    synthesize_audio(log["turns"], audio_path)
    transcript = transcribe(audio_path)
    return {
        "log": log["title"],
        "audio_path": str(audio_path),
        "transcript": transcript,
        "incidents": extract_incidents(transcript),
    }
