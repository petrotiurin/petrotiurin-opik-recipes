# voltagent-restaurant-reservations

*A VoltAgent table-booking assistant whose every llm span arrives in Opik with tokens and dollars attached.*

![Node](https://img.shields.io/badge/node-20.19%2B-339933?style=flat&logo=node.js&logoColor=white)
![VoltAgent](https://img.shields.io/badge/%40voltagent%2Fcore-2.11-1b1f23?style=flat)
![Opik](https://img.shields.io/badge/Opik-OTLP%20ingestion-2f54eb?style=flat)

VoltAgent traces with OpenTelemetry, and pointing its exporter at Opik works on the first try: you get a trace per request. What you don't get is the useful half. Every span shows up as `general`, with no model, no token counts and no cost, because VoltAgent's attribute names (`llm.model`, `llm.usage.prompt_tokens`) are not the `gen_ai.*` names Opik's OTel ingestion looks for. This example shows the gap and closes it with a small exporter wrapper, using a reservation assistant for a made-up restaurant group as the workload.

## What you'll build

An agent for the fictional Saltmarsh Hospitality Group (Saltmarsh Oyster Bar, Fennel & Flame, Kiln Street Noodles) with three tools over an in-memory reservation book: `check_availability`, `book_table` and `cancel_reservation`. `npm run demo` sends four guest requests: an availability question, a booking, a request for a slot that is full, and a cancellation of the booking made earlier.

Tracing lives in `src/observability.ts` and `src/mapping.ts`. The first plugs an OTLP/protobuf exporter into `VoltAgentObservability`; the second is a pure function that rewrites each span's attributes to `gen_ai.*` just before export. Neither the agent nor the tools know tracing exists. VoltAgent is not one of Opik's SDK integrations, so this is plain OpenTelemetry rather than a purpose-built wrapper.

## See it in Opik

Open the `voltagent-restaurant-reservations` project. There are four traces, one per guest request, named `saltmarsh-reservation-assistant`. In a verified run their usage was 438, 488, 504 and 603 total tokens, with estimated costs between about $0.00008 and $0.00011 each (roughly $0.0004 for the whole demo).

Open the booking trace (603 total tokens, four spans). The root is a `general` span holding the agent run. Under it sit an `llm` span (`llm:generateText`, model `gpt-4o-mini`, provider `openai`, 553 prompt and 50 completion tokens, cost shown in the Estimated cost column), and two `tool` spans: `tool.execution:check_availability` and `tool.execution:book_table`. The `book_table` span's input contains the arguments the model chose (restaurant, date, time, party size, guest name) and its output holds the confirmation id `SM-4201`. In the traces list, the Usage and Estimated cost columns are populated for every row. The cancellation trace (438 tokens) shows a `cancel_reservation` call with `{"confirmation_id": "SM-4201"}`.

Note that VoltAgent records one `llm` span per request that sums the usage of the whole generation, so a trace with a tool round trip still shows a single llm span.

Now run the unmapped version (step 4 below). The same four traces arrive, but all spans are type `general`, model is empty, usage is empty, and cost is null.

## Run it yourself

1. `npm install`
2. `cp .env.example .env` and set `OPENAI_API_KEY`. A default local Opik at `http://localhost:5173/api` with workspace `default` needs nothing else. For any other deployment set `OPIK_URL_OVERRIDE`, `OPIK_WORKSPACE` and, if it requires one, `OPIK_API_KEY` (Opik Cloud: `OPIK_URL_OVERRIDE=https://www.comet.com/opik/api`).
3. `npm run demo`, then open the project above.
4. For the before picture: `OPIK_GENAI_MAPPING=off npm run demo`.

Offline tests (no keys, no Opik): `npm test`. They never import the exporter, so a test run sends nothing to Opik; there is no tracking switch to flip because tracing only starts when `demo.ts` registers the exporter.

## Poke around

- Run with `OPIK_GENAI_MAPPING=off` and compare the trace and span views with the mapped run.
- Ask for a party of 8 in `src/demo.ts` and see which tool the agent calls, and how it words the refusal.
- Change the model in `src/agent.ts` to `anthropic/claude-haiku-4-5` (needs `ANTHROPIC_API_KEY`). The mapping infers `anthropic` from the model name; check that cost stays non-null.
- Switch to a model name `providerOf` doesn't recognize and watch cost go null (see Gotchas).

## Gotchas we hit

**Every span is `general`, usage and cost are empty.** VoltAgent emits `llm.model` and `llm.usage.*`, which Opik ignores. Copy them to `gen_ai.request.model` and `gen_ai.usage.prompt_tokens|completion_tokens|total_tokens` on an exporter wrapper (`mapToGenAI` in `src/mapping.ts`), applied to `span.attributes` before the inner exporter runs.

**Usage appears but `total_estimated_cost` is null (or provider shows the model name).** Cost needs a recognized provider, and VoltAgent's `llm.model` is just `gpt-4o-mini` with no provider. Setting the provider to the model name, as a first attempt here did, gives no price. Set `gen_ai.provider.name` to `openai` (`providerOf` infers it from the model name).

**Nothing arrives, or the request is rejected.** Opik's OTLP endpoint needs the `Comet-Workspace` header and, on authenticated deployments, `Authorization`. The `projectName` header chooses the project; `src/observability.ts` sets all three.

## How it's put together

- `src/book.ts`: the fictional restaurants and the in-memory reservation book.
- `src/tools.ts`: the three VoltAgent tools.
- `src/agent.ts`: the assistant's instructions, model and tools.
- `src/observability.ts`: OTLP/protobuf exporter, Opik headers, mapping wrapper (`OPIK_GENAI_MAPPING=off` disables it).
- `src/mapping.ts`: pure `llm.*` to `gen_ai.*` rewrite and provider inference.
- `src/env.ts`: loads `.env` without overriding real environment variables.
- `src/demo.ts`: four scripted requests; shuts the exporter down so the last spans flush.
- `tests/`: vitest tests for the book, the tools, and the attribute mapping.

---

*built with Opik · inspired by Opik's examples and documentation*
