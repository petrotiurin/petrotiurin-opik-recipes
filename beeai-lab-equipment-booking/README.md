# beeai-lab-equipment-booking

*A BeeAI ReAct agent that books shared lab equipment, with every thought, model call and tool call showing up in Opik.*

![Node](https://img.shields.io/badge/node-20%2B-339933?style=flat&logo=node.js&logoColor=white)
![BeeAI](https://img.shields.io/badge/beeai--framework-0.1.13-f5c518?style=flat)
![OpenInference](https://img.shields.io/badge/OpenInference-instrumentation--beeai%201.6.9-6f42c1?style=flat)

A booking agent has to get three things right in order: check that the person is trained, check that the slot is free, and only then book. When it answers "sorry, you need the induction first", you want to know whether it really called the training tool or just guessed. BeeAI's `ReActAgent` hides that loop behind one `agent.run()` call; its OpenInference instrumentation turns the loop into OpenTelemetry spans, and Opik ingests them over OTLP, so no Opik SDK is in the code.

The setting is the fictional Halvorsen Teaching Lab, which shares a confocal microscope, a floor centrifuge and a resin 3D printer between a few researchers.

## What you'll build

- Three tools over in-memory data: `check_availability`, `check_training`, `book_equipment`. The booking tool enforces the rules itself, so a careless agent gets a refusal instead of a silent double booking.
- A ReAct agent on `gpt-4o-mini` created fresh for each request, so each request is its own trace.
- A small CLI that plays three scenarios: `simple` (trained user, free slot), `conflict` (slot already taken) and `untrained` (no printer induction).

## See it in Opik

Open the `beeai-lab-equipment-booking` project after one `npm run demo`. You get three traces, all named `beeai-framework-main`, one per scenario. In the run we verified they had 26, 42 and 26 spans (in scenario order they appear newest first):

- `untrained`: 2 iterations. `check_training` returned `{"trained":false,"required_training":"Resin handling and ventilation induction"}` and the second turn was the refusal.
- `conflict`: 3 iterations: training check, `check_availability` (free windows `09:00-10:00` and `13:00-17:00`), then the offer of another window.
- `simple`: only 2 iterations. `gpt-4o-mini` made the training call, then its second turn returned just the tool list (`Function Name: check_availability`) as the final answer, so nothing was booked. The CLI prints a `(!)` line when an answer is off like this. Models vary from run to run (other runs booked 13:00-15:00 after four iterations); the trace is where you see which turn went wrong, and the CLI exits 0 either way.

Open a trace and expand it:

- `iteration-1`, `iteration-2`, ... are the ReAct turns, one span each.
- `backend.openai.chat.start-N` / `success-N` / `finish-N` are the model calls, typed `llm`, with provider `openai` and model `gpt-4o-mini`. The `success` spans carry token usage and a cost, e.g. 0.00024 USD for one call. Trace totals were 2,643, 4,089 and 2,535 tokens, and 0.000477, 0.000733 and 0.000427 USD.
- `tool.dynamic.checkTraining.start-1` / `success-1` (also `checkAvailability`, `bookEquipment`) are typed `tool`. The `start` span has the arguments the model chose; the `success` span has the JSON the tool returned.
- Everything else (the root span, iterations, `agent.react.*` events) is `general`.

These span types and the cost exist because `src/tracing.ts` adds attributes to the spans before export; see the gotchas below.

## Run it yourself

1. `cd beeai-lab-equipment-booking && npm install`
2. `cp .env.example .env` and set `OPENAI_API_KEY` (a repo-root `.env` also works).
3. Have an Opik instance reachable. Defaults are `OPIK_URL_OVERRIDE=http://localhost:5173/api/` and `OPIK_WORKSPACE=default`; set `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud.
4. `npm run demo` runs all scenarios, or `npm run demo -- --scenario conflict` runs one (`simple`, `conflict`, `untrained`).
5. Open the `beeai-lab-equipment-booking` project in Opik.

A full run takes 15-30 seconds and costs about a quarter of a cent of `gpt-4o-mini`.

Tests run offline: `OPIK_TRACK_DISABLE=true npm test`. That variable makes `setupTracing()` skip the exporter; the tests never load a model.

## Poke around

- Make the printer scenario's user `ada` (trained on the confocal and centrifuge, not the printer) and compare: still a refusal, same two-iteration shape.
- Add a booking to the `conflict` seed that fills the whole day and see what the agent offers.
- Lower `maxIterations` in `src/agent.ts` to 1 and rerun `simple`: the loop is cut off after the first model call, and the trace shows how far it got.
- Set `BOOKING_MODEL=gpt-4.1-mini` and compare iteration counts per scenario.

## Gotchas we hit

**No traces appear in Opik and no error is printed.** The OpenInference BeeAI instrumentation 1.6.9 only patches `beeai-framework` `>=0.1.9 <0.1.14`. With a newer framework (we tried 0.1.32) it logs a version-conflict message through the OpenTelemetry diag logger, which is silent by default, and records nothing. Pin `"beeai-framework": "0.1.13"` and `"@ai-sdk/openai": "^1.3.13"`. Newer frameworks also need extra peer packages that make `npm install` fail with `ERESOLVE`.

**Still no traces after pinning the version: the project never appears.** Under `tsx` the framework is already loaded before OpenTelemetry's module hook can patch it. `tracing.ts` calls `instrumentation.manuallyInstrument(beeaiFramework)` right after `sdk.start()` (without that line a run exported zero traces), and `cli.ts` imports `agent.ts` only after `setupTracing()` has run.

**`total_estimated_cost` is empty and spans show no provider.** BeeAI's OpenInference spans carry token counts but neither provider nor model attributes Opik prices from. `annotateSpans()` in `src/tracing.ts` sets `gen_ai.system=openai` and `gen_ai.request.model` on LLM spans inside the exporter's `export()`; setting them in a `SpanProcessor.onEnd` does nothing because ended spans are immutable.

**Tool calls show up as `general` spans.** Opik types spans from the attributes it recognises, not from OpenInference's `openinference.span.kind`. The same `annotateSpans()` sets `opik.span_type=tool` on TOOL spans, which Opik honours.

**`AI SDK Warning: System messages in the prompt or messages fields...` repeats on every model call.** BeeAI 0.1.13 puts its ReAct system prompt in the messages array of the Vercel AI SDK. The notice comes from a plain `console.warn` and is harmless; there is no global switch for it, so just ignore it (the `AI_SDK_LOG_WARNINGS` flag does not cover this message).

## How it's put together

- `src/store.ts` — fictional equipment, training records and the in-memory `LabStore`.
- `src/tools.ts` — the three tool functions and their BeeAI `DynamicTool` wrappers.
- `src/agent.ts` — instructions, the agent factory and `handleRequest()`.
- `src/tracing.ts` — OpenTelemetry setup: BeeAI instrumentation, the protobuf OTLP exporter aimed at Opik, and `annotateSpans()` (provider, model, tool type).
- `src/scenarios.ts` — the three scripted requests with seeded bookings and expected outcomes.
- `src/cli.ts` — loads env, parses `--scenario`, runs the scenarios, flushes the exporter.
- `tests/tools.test.ts`, `tests/tracing.test.ts` — offline tests for the tools, scenarios and the tracing-disabled path.

---

*built with Opik · inspired by Opik's examples and documentation*
