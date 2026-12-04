<div align="center">

# Kestrel Ridge, Checked by a Code-Writing Agent

**`smolagents-weather-station-analyst`**

*Ask a CodeAgent about a mountain weather station, then read the pandas it wrote and the logs it got back.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![smolagents](https://img.shields.io/badge/smolagents-CodeAgent-FFD21E?style=flat)
![Opik](https://img.shields.io/badge/Opik-OpenTelemetry-2f54eb?style=flat)

</div>

---

Sensor data is dirty in boring ways: a day nobody recorded, a wind gauge that
froze on one value for a week, a barometer that reports `-999` when a read
fails. An agent that answers by writing Python will happily average straight
through all of it and hand you a tidy sentence. The only way to know whether it
noticed is to read what it actually ran. This example gives you a small agent,
a CSV with exactly those three faults planted in it, and tracing that puts every
generated snippet and every execution log in front of you in Opik.

## What you'll build

A Hugging Face smolagents `CodeAgent` (`gpt-4o-mini`, pandas as its only extra
import) that answers three questions about `data/kestrel_ridge_2025.csv`, 89 daily
readings from a fictional station for January to March 2025:

| Planted fault | Where |
|---|---|
| Missing day (no row at all) | 14 Feb |
| Wind sensor stuck at 12.4 kph | 3-9 Mar |
| `-999` pressure sentinel | 22 Jan |

The questions are phrased the way a person would ask them (average February
temperature, March wind, lowest pressure), not as "find the bug". At the end
`main.py` prints the planted ground truth, computed independently in
`station.py`, so you can compare it with what the agent said.

Tracing uses the OpenInference smolagents instrumentor with an OTLP exporter
pointed at Opik. There are no decorators in the agent code.

## See it in Opik

Open the **smolagents-weather-station-analyst** project. You get three traces,
all named `CodeAgent.run`, one per question. In my run each held 8 spans:
three `Step N` spans (type general), three `OpenAIModel.generate` spans (type
llm), one `FinalAnswerTool` span, and the `CodeAgent.run` root.

- **The code the agent wrote** is in the output of each `OpenAIModel.generate` span:
  a "Thought:" paragraph followed by the `<code>` block.
- **What the code printed** is in the output of the matching `Step N` span, under
  "Execution logs:". Step 1 is always the same story: `df.info()` and `head()`,
  which already show 89 rows where a quarter should have 90.
- **Token counts and cost** sit on the generate spans: about 2,100 prompt tokens
  on step 1 growing past 3,200 by step 3, and roughly $0.0004 to $0.0006 per
  call. A whole trace costs under a cent.

What the traces showed me: in the pressure question, step 2 printed
`Lowest pressure: -999.0` in its execution log, and the agent filtered the
sentinel and said so. In the wind question the agent reported a max of 33.8
kph and flagged "suspicious behavior" on 13 March, a date that is merely
windy. The stuck sensor on 3-9 March never appeared in any code it wrote. In the
February question it counted 27 days of readings and never remarked that
February has 28. Each of those verdicts is visible by reading the spans, no
ground truth needed. Model output varies from run to run, so yours will differ;
that is the point of looking.

## Run it yourself

1. `cd smolagents-weather-station-analyst && cp .env.example .env`, then put your `OPENAI_API_KEY` in it.
2. Have an Opik instance reachable. The defaults are a local install
   (`OPIK_URL_OVERRIDE=http://localhost:5173/api/`, `OPIK_WORKSPACE=default`). For an
   authenticated deployment such as Opik Cloud also set `OPIK_API_KEY`, and point
   `OPIK_URL_OVERRIDE` and `OPIK_WORKSPACE` at it.
3. `uv sync`
4. `uv run main.py` (about a minute, under one cent of OpenAI usage)
5. Open the project and click into a trace.

Offline tests, no keys needed and no traces sent:
`env -u OPENAI_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`

## Poke around

- Edit `data/make_data.py` (move the stuck window, or add a second dead sensor),
  run it, and see whether the agent's code ever looks at that column.
- Ask "how many days of data are missing in the quarter?" and compare the code
  it writes with `station.missing_days`.
- Add a line to `BRIEFING` telling the agent to check for gaps and constant runs
  before answering, then compare the step-1 code and the final answers.
- Remove `"pandas"` from `additional_authorized_imports` and watch the executor
  reject the import in the step logs.

## Gotchas we hit

**Symptom:** llm spans show the model `gpt-4o-mini` but cost is empty.
**Cause:** the instrumentor sets only the model name; Opik prices a span from
model plus provider, and the provider comes from the `gen_ai.system` attribute.
**Fix:** tag model spans before export. Ended spans are immutable, so the example
does it in an exporter subclass (`ProviderTaggingExporter` in `tracing.py`) that
sets `gen_ai.system="openai"` on spans carrying `llm.model_name`.

**Symptom:** a first attempt that mutated attributes in a `SpanProcessor.on_end`
changed nothing and raised no error you can see.
**Cause:** `span.attributes` is immutable after the span ends; the SDK swallows
the `TypeError`.
**Fix:** replace `span._attributes` with a plain dict in the exporter, as above.

**Symptom:** spans arrive in "Default Project".
**Cause:** OTLP has no project argument; Opik reads it from a header.
**Fix:** send `projectName=<project>` alongside `Comet-Workspace` (and
`Authorization` when you use an API key). `tracing.otlp_settings` builds them.

## How it's put together

- `main.py` - loads env, installs tracing, builds the CodeAgent, asks the three questions, prints ground truth.
- `tracing.py` - OTLP endpoint and headers, the provider-tagging exporter, the instrumentor; a no-op when `OPIK_TRACK_DISABLE` is set.
- `station.py` - plain-pandas detectors for the planted faults, used as ground truth.
- `data/kestrel_ridge_2025.csv` - the committed fixture; `data/make_data.py` regenerates it.
- `tests/test_station.py` - detectors, header building, the exporter tag, and an agent build with tracking off.

---

*built with Opik · inspired by Opik's examples and documentation*
