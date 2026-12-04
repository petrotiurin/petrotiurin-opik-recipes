# pydantic-ai-calendar-event-extraction

*Typed calendar events from messy email, plus a test suite that notices when the model makes up a date.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![Pydantic AI](https://img.shields.io/badge/pydantic--ai-2.x-E92063?style=flat)
[![Opik](https://img.shields.io/badge/Opik-2.4-2f54eb?style=flat)](https://github.com/comet-ml/opik)

Ask an LLM to turn "can we push the sync to thurs, 2 to 3:30?" into a `CalendarEvent` and
you get a tidy record with a date, a time and a room. Ask it about "we should grab lunch
sometime next week" and you *still* get a tidy record with a date. The schema guarantees the
shape of the output, not that the values were ever in the email. This example puts a
Pydantic AI agent behind a small CLI, traces every extraction in Opik through OpenTelemetry,
and runs a test suite that judges each result against plain-language assertions.

## What you'll build

- `CalendarEvent` (`models.py`): title, date, start and end time, location and attendees, with
  everything except the title optional.
- An agent (`agent.py`) on `gpt-4o-mini` that resolves relative dates against the email's
  *Sent* header and is told to leave unknowns null.
- Tracing (`tracing.py`): Pydantic AI has no Opik callback, so it emits OpenTelemetry spans
  through Logfire and an OTLP exporter points them at Opik.
- A suite (`suite.py`) of six fictional emails in `data/emails.json`: a rescheduled meeting,
  a dinner with no end time, a webinar, an all-day offsite, a vague lunch with no agreed day,
  and a dentist reminder that gives a duration instead of an end time. Three global assertions
  apply to every email and each email adds two of its own. Every item runs three times and
  needs two passes.
- A CLI (`cli.py`) with `extract` and `suite` subcommands.

## See it in Opik

Open the **pydantic-ai-calendar-event-extraction** project. After one `extract` run and one
`suite` run it holds 24 traces: 6 from `extract` (rooted at `extract_event`) and 18 from the suite
(6 emails times 3 runs, rooted at `evaluation_task`). Inside a suite trace there are two branches.
The first is `task` > `extract_event` > `invoke_agent agent` > `chat gpt-4o-mini`: the email as
input, the event as output, and the model call with token counts (about 354 prompt and 54
completion tokens) and a cost near $0.00009. The second is `metrics_calculation`, the LLM judge's
own calls. Both runs together, judge included, cost about one cent.

Then open the **Experiments** tab and pick `gpt-4o-mini-baseline`. The run passed 4 of 6
emails (67%). The two failures show the point of the suite:

- **maybe-lunch** fails. The email only says "sometime next week, I'll get back to you", yet
  the agent returned a date in every run: `2026-03-16` in some and `2026-03-17` in others (the
  extract and suite runs together disagree two to two). It also filed "the noodle place" as the
  location, though that was only a suggestion. Nothing in the JSON looks wrong; only the
  assertions say it is invented.
- **webinar** fails because the speaker, Wren Adeyemi, is listed under `attendees` in every run,
  and sometimes as one string together with the employer ("Wren Adeyemi, Larchmont Systems").

The other four emails passed in all three runs, including the dentist visit where the agent
derived the 09:55 end time from the 40-minute duration. The suite's `runs_per_item: 3, pass_threshold: 2` policy lets an item absorb one unlucky
extraction or judgement before it flips to a fail.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and run an Opik instance (the default local install
   serves `http://localhost:5173/api/`).
2. `cp .env.example .env` and set `OPENAI_API_KEY`. Adjust `OPIK_URL_OVERRIDE` and
   `OPIK_WORKSPACE` if yours differ; add `OPIK_API_KEY` only for authenticated deployments
   such as Opik Cloud.
3. `uv sync`
4. `uv run calendar-events extract` prints one event per email (six traces).
5. `uv run calendar-events suite` creates the suite, runs it, and prints the pass rate and the
   experiment link.

Tests need no keys and no Opik:
`OPIK_TRACK_DISABLE=true uv run pytest`.

## Poke around

- Delete "Never guess or invent values" from the system prompt in `agent.py`, re-run `suite`
  and compare the new experiment with the baseline.
- Change `MODEL` to `openai:gpt-4o` and name the run differently to see whether the bigger
  model still invents a date for the vague lunch.
- Add an email of your own to `data/emails.json` and a matching entry in `EXPECTATIONS`.
- Set `runs_per_item` to 1 in `suite.py` and see how many items flip between runs.

## Gotchas we hit

**`TypeError: DatasetItem() got multiple values for keyword argument 'id'` on `suite.insert`.**
Item `data` is spread into the dataset item, and `id` is already the item's own id, so a data
key named `id` collides. Rename it, as `to_data` in `suite.py` does with `email_id`.

**`UserError: Set the OPENAI_API_KEY environment variable` when running the tests or importing
the package.** Pydantic AI builds the model client when the `Agent` is created. Pass
`defer_model_check=True` so the check happens at the first run instead, which keeps imports and
offline tests key-free.

## How it's put together

- `src/calendar_events/models.py`: `CalendarEvent` and the `Email` input with its prompt format.
- `src/calendar_events/agent.py`: the Pydantic AI agent and the `@opik.track`-ed `extract_event`.
- `src/calendar_events/tracing.py`: OTLP endpoint and headers, Logfire plus `OpikSpanProcessor`, flush.
- `src/calendar_events/suite.py`: assertions, item building, `run_tests` call.
- `src/calendar_events/cli.py`: the `extract` and `suite` commands.
- `data/emails.json`: the six fictional emails.
- `tests/test_app.py`: offline tests for prompt format, suite items, OTLP settings, and a traced call with a stub model.

---

*built with Opik · inspired by Opik's examples and documentation*
