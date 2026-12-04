# mastra-banking-agent

**Watch a banking assistant decide, in public: every tool call, its arguments and its result, as spans in Opik.**

![Node](https://img.shields.io/badge/node-22.13%2B-339933?style=flat&logo=node.js&logoColor=white)
![Mastra](https://img.shields.io/badge/%40mastra%2Fcore-1.74-0b0b0b?style=flat)
![Opik](https://img.shields.io/badge/Opik-OTLP%20ingestion-2f54eb?style=flat)

When a banking assistant freezes the wrong card or quotes a stale balance, the chat transcript tells you nothing about why. Was it the model's choice of tool, the argument it invented, or what the backend returned? This example is a small assistant for Harbor & Pine Bank (fictional), built with [Mastra](https://mastra.ai/), whose agent loop is exported to Opik over OpenTelemetry. Each customer request becomes a trace tree with real `execute_tool` spans.

## What you'll build

One Mastra `Agent` on `gpt-4o-mini` with three tools over an in-memory ledger, so only the model call leaves your machine:

- `get_balance(account_id)`
- `list_transactions(account_id, limit)`
- `freeze_card(card_id)`, which flips a card to frozen

Tracing lives in one file, `src/mastra.ts`: Mastra's `Observability` layer plus an `OtelExporter` pointed at Opik's OTLP endpoint. Neither the agent nor the tools mention tracing. `npm run demo` plays three scripted requests: a balance check (one tool), "last 3 transactions, anything unusual?" (one tool with `limit: 3`), and "my card ending 4417 was stolen, freeze it and tell me the last charge" (two tools in one turn).

## See it in Opik

Open the **mastra-banking-agent** project. You'll find 3 traces named `invoke_agent harbor-bank-assistant`, each with 15 to 18 spans. Expand the third one, the stolen-card request:

- An `agent_step` span per loop iteration, each holding a `chat gpt-4o-mini` span (type `llm`) with token usage and a non-null cost (around $0.00008 per call).
- Two `execute_tool` spans of type `tool`: `execute_tool listTransactions` with input `{"account_id":"ACC-CHK-001","limit":1}` and the returned transactions, and `execute_tool freezeCard` with `{"card_id":"CARD-4417"}` returning `{"status":"frozen"}`. Click either one to read exactly what the model asked for and what came back.
- The trace row rolls up 728 prompt and 98 completion tokens.

That is the debugging story: a wrong answer with correct tool results is a prompt problem; a correct answer built on an invented account id is a grounding problem; a `freezeCard` span you didn't expect is an authorization problem. Without the tool spans these look identical.

One limit to know: the trace-level **Output** column is empty. Mastra's OTel mapping puts the agent's answer inside the `invoke_agent` span attributes rather than in a field Opik treats as the trace output, so read the answer on the `invoke_agent` span's input/attributes or on the final `chat` span's output. The tracing also emits internal helper spans (`processor_run`, `model_chunk`, `generic`) of type `general`; collapse them to focus on `agent_step`, `chat` and `execute_tool`.

## Run it yourself

1. `cd mastra-banking-agent && npm install` (Node 22.13+)
2. `cp .env.example .env` and set `OPENAI_API_KEY`. Point `OPIK_URL_OVERRIDE` and `OPIK_WORKSPACE` at your Opik (the defaults match a local install at `http://localhost:5173/api`, workspace `default`). Set `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud.
3. `npm run demo`
4. Open the `mastra-banking-agent` project in Opik and click the newest trace.

Tests run offline with no keys: `OPIK_TRACK_DISABLE=true npm test`. The flag makes `src/mastra.ts` skip the exporter entirely.

## Poke around

- Ask for something with no matching tool ("transfer 50 EUR to Ana") and see the trace contain no `execute_tool` span at all.
- Query a made-up account (`ACC-XYZ`): the tool span returns `{"error": ...}` and you can watch how the agent words it.
- Change the instructions to drop "Never state a balance from memory" and ask a balance twice; compare how many `execute_tool` spans appear.
- Set `maxSteps: 1` in `src/demo.ts`: the trace shrinks to one `chat` span that never reaches a tool result.

## Gotchas we hit

- **Nothing shows up in Opik and the exporter logs `Export failed with non-retryable error: OTLPExporterError: Bad Request`.** Opik answers 400 `Cannot find field: schemaUrl in message opentelemetry.proto.resource.v1.Resource` when it receives OTLP over JSON from this exporter. Use protobuf: `protocol: "http/protobuf"` in the `OtelExporter` provider and add `@opentelemetry/exporter-trace-otlp-proto` to your dependencies.
- **Spans land in "Default Project", or are rejected.** Opik reads the project from a `projectName` header and the workspace from `Comet-Workspace`: `headers: { "Comet-Workspace": ws, projectName: "mastra-banking-agent" }`, plus `Authorization: <OPIK_API_KEY>` when your deployment requires a key.
- **The trace's Output column is empty.** See above: Mastra's mapping doesn't populate it. The answer is on the `invoke_agent` span attributes and the last `chat` span.
- **Last spans missing when the script exits.** The exporter batches. Call `await mastra.shutdown()` before exit, as `src/demo.ts` does.

## How it's put together

- `src/tools.ts`: the fictional ledger (a small `Ledger` class) and the three tools.
- `src/agent.ts`: the assistant's instructions, model and tools.
- `src/mastra.ts`: the Mastra instance and the Opik `OtelExporter` wiring; the only place tracing is configured.
- `src/demo.ts`: loads env vars, plays the three requests, shuts the exporter down to flush.
- `tests/tools.test.ts`: vitest checks for the tools and for building Mastra with tracing disabled.
- `.env.example`: the settings the example reads.

---

*built with Opik · inspired by Opik's examples and documentation*
