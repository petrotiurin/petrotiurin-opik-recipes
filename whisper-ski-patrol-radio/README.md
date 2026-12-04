# whisper-ski-patrol-radio

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-TTS%20%2B%20transcribe%20%2B%20chat-412991?style=flat)
![Opik](https://img.shields.io/badge/Opik-2.4-2f54eb?style=flat)

**Fictional ski-patrol radio chatter, spoken, transcribed, and boiled down to an incident list, with the audio one click away from every trace.**

Radio traffic is messy: call signs, half-sentences, "copy that". A pipeline that turns it into a tidy list of incidents (where, how bad, what was sent) can be wrong in two places, the ears (speech-to-text) or the brain (the model reading the transcript), and by the time you see the list the sound is gone. This example keeps the sound. Every pipeline run is a trace with the MP3 attached, and a small test suite checks the extracted incidents against the transcript.

## What you'll build

- `logs.py`: two made-up radio logs for a fictional "Kestrel Ridge" resort, each turn tagged with a TTS voice (patrol units and dispatch sound different).
- A pipeline per log: OpenAI text-to-speech (`gpt-4o-mini-tts`) renders the turns into one MP3, speech-to-text (`gpt-4o-mini-transcribe`) turns it back into text, and `gpt-4o-mini` extracts incidents with `location`, `severity` (minor / moderate / critical) and `resources_dispatched`.
- An Opik test suite (`evaluate.py`) with two LLM-judge assertions, run three times per item with an execution policy so a single noisy judge verdict does not decide the result.

The audio is generated on every run, so nothing binary is committed.

## See it in Opik

Open the **whisper-ski-patrol-radio** project. After one `main.py` run there are two traces named `radio-log-pipeline`, one per log. Open either one:

- The trace has an attachment, `saturday-morning.mp3` (about 880 KB) or `sunday-afternoon.mp3` (about 780 KB). Play it in the trace panel: that is exactly what the transcriber heard.
- The span tree shows `synthesize-audio` (a tool span) with one `audio.speech.create` llm span per radio turn (6 or 7 of them, model `gpt-4o-mini-tts`, cost filled in), then `transcribe` (llm span, model `gpt-4o-mini-transcribe`, audio-token usage and cost), then `extract-incidents` wrapping the `chat_completion_create` call for `gpt-4o-mini`.
- Read `transcribe`'s output next to the audio, then `extract-incidents`'s output next to the transcript, and you can tell in seconds whether the ears or the brain got it wrong.

`evaluate.py` adds a test suite named `ski-patrol-incident-suite`, and each run shows up as an experiment on its dataset. In the verified run both items passed, 6/6 judge verdicts per assertion (2 items x 3 runs), pass rate 100%. The suite also produces `evaluation_task` traces in the same project: 6 per run (2 items x 3 runs), each with the extraction call and the judge call inside. The judge did not flake in this run; the 3-run majority is there for the runs where it does.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and run `cp .env.example .env`, then set `OPENAI_API_KEY`.
2. Point at your Opik. A default local install needs nothing. For another deployment set `OPIK_URL_OVERRIDE` and `OPIK_WORKSPACE`, and `OPIK_API_KEY` if it requires one (e.g. Opik Cloud).
3. `uv sync`
4. `uv run main.py` (about 35 seconds, a couple of cents): synthesizes the audio into `audio/`, transcribes it, prints both incident lists.
5. `uv run evaluate.py`: runs the suite (reuses the transcripts from step 4, or regenerates them).
6. Open the project and a `radio-log-pipeline` trace.

Offline tests: `env -u OPENAI_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`. `OPIK_TRACK_DISABLE=true` turns Opik tracing off, so tests add no traces.

## Poke around

- Edit a turn in `logs.py` so dispatch only says "I'll look into a snowmobile" and see whether the resource list still includes it; the second assertion is about exactly that.
- Swap `TRANSCRIBE_MODEL` for `whisper-1` and compare the `transcribe` span's output, and note that it reports no token usage.
- Change `runs_per_item` in `evaluate.py` to 1 and run the suite a few times; compare how stable the verdicts are with and without the execution policy.
- Delete the sentence about "requested and never confirmed" in `EXTRACT_PROMPT` and run the suite.

## Gotchas we hit

**The `transcribe` span shows no tokens and no cost.**
`track_openai` wraps chat completions and text-to-speech (`audio.speech.create` spans have usage and cost), but not `audio.transcriptions.create`, so the call was only covered by the plain `@opik.track` span. Fix: make the function an llm span and report usage yourself, asking for `response_format="json"` so the response carries `usage`:

```python
@opik.track(name="transcribe", type="llm", project_name=PROJECT)
def transcribe(path): ...
    opik_context.update_current_span(model="gpt-4o-mini-transcribe", provider="openai",
        usage={"prompt_tokens": u.input_tokens, "completion_tokens": u.output_tokens, "total_tokens": u.total_tokens})
```

**`OpenAIError: Missing credentials` when importing the module in tests.**
Building `track_openai(OpenAI())` at import time needs a key. The client is created lazily in `get_client()` instead, so tests can import and stub it with no key.

## How it's put together

- `logs.py`: the two fictional radio logs with per-turn voices.
- `pipeline.py`: TTS, transcription, incident extraction and parsing, and the traced `process_log` (attaches the MP3).
- `main.py`: runs both logs, caches transcripts, prints incidents, flushes Opik.
- `evaluate.py`: the test suite, judge assertions and the 3-runs execution policy.
- `tests/test_pipeline.py`: offline tests for the parser, audio joining, and the traced functions with tracking disabled.

*built with Opik · inspired by Opik's examples and documentation*
