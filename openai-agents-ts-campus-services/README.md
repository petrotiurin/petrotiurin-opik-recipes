<div align="center">

# Marlowe Hill Student-Services Desk

**`openai-agents-ts-campus-services`**

*A triage agent, three campus specialists, and an Opik trace that shows who handled what.*

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat&logo=typescript&logoColor=white)
![OpenAI Agents SDK](https://img.shields.io/badge/%40openai%2Fagents-0.23.1-412991?style=flat&logo=openai&logoColor=white)
![Opik](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)

</div>

---

A student writes "what is that hold about?" and gets a confident answer. Which desk answered? Did the triage agent route it correctly, or did the registrar guess about billing? And is this turn related to the transcript request they made two messages ago? Multi-agent apps hide all of that behind a final string.

This example is a fictional university help desk built on the **OpenAI Agents SDK for TypeScript**. Every turn becomes an Opik trace with the handoff and each tool call visible as spans, and turns from one conversation are grouped into a **thread**.

## What you'll build

- A **Triage Agent** that never answers itself; it hands off to one of three specialists on `gpt-4o-mini`.
- **Housing** (`find_rooms`, `request_room_change`), **Financial Aid** (`get_aid_status`, `request_payment_plan`) and **Registrar** (`check_holds`, `order_transcript`) agents. Their tools read fictional records in `src/data.ts`, so no other API or key is needed.
- `src/opikProcessor.ts`, a ~150-line `TracingProcessor` that copies the Agents SDK's trace and span tree into Opik.
- A scripted demo of three two-turn conversations. The third one crosses desks on purpose: the registrar finds a billing hold, then the student's follow-up should land with financial aid.

**How Opik is wired, honestly:** Opik's integration list has an OpenAI Agents entry, but it is Python-only. There is no TypeScript integration for this SDK, so the processor here is hand-written against the `opik` client (`client.trace`, `parent.span`). It is registered with `setTraceProcessors`, which also replaces the SDK's default exporter, so traces go to Opik and not to OpenAI's tracing dashboard.

## See it in Opik

Open the **`openai-agents-ts-campus-services`** project. After one run it holds **6 traces** (3 conversations x 2 turns), each named `Campus services turn`.

- **Trace tree.** Open the transcript-request turn. Under `Agent workflow` you get `Triage Agent` with one `llm` span, then a `general` span `Handoff: Triage Agent -> Registrar Agent`, then `Registrar Agent` with an `llm` span, a `tool` span `check_holds` (arguments `{"studentId":"S1042"}`, result listing the `Bursar: unpaid balance` hold) and a final `llm` span. Every `llm` span shows `gpt-4o-mini`, token usage and a cost (single calls cost between about $0.00004 and $0.0001; a whole turn is $0.00015 to $0.00025).
- **Threads tab.** There are 3 threads, `housing-swap-...`, `aid-balance-...` and `transcript-hold-...`, each with 2 turns. The last one reads as a story: transcript refused because of a hold, then "What is that hold about, and can I pay it off in installments?", whose trace shows `Handoff: Triage Agent -> Financial Aid Agent` followed by `get_aid_status` and `request_payment_plan` tool spans.
- **Feedback scores.** Each trace carries `routed_to_expected_desk` (1 when the agent that answered matches the script). All 6 scored 1 in my run. Filter on it in the trace list and misroutes surface by themselves.
- Trace input and output columns show the student's message and the final reply.

One thing the tree makes visible: in the last turn the student never named a term, yet the model called `request_payment_plan` anyway and the reply quotes a 3 month plan. The tool span shows the arguments it chose.

## Run it yourself

1. Use Node 20+ and install: `npm install`
2. `cp .env.example .env` and set `OPENAI_API_KEY`. The demo also reads a `.env` in any parent folder.
3. Point at your Opik. Defaults match a local self-hosted install; set these only if yours differs: `OPIK_URL_OVERRIDE=http://localhost:5173/api/`, `OPIK_WORKSPACE=default`, and `OPIK_API_KEY` for authenticated deployments such as Opik Cloud.
4. `npm run demo` (about 30 seconds, roughly $0.002 of `gpt-4o-mini`).
5. Open the project in Opik as described above.

Offline checks: `npm test` and `npm run typecheck`. They need no keys. The Opik TypeScript SDK has no tracking-off switch that I could find, so the tests simply never build a real Opik client (a fake stands in) and `vitest.config.ts` sets `OPENAI_AGENTS_DISABLE_TRACING=true` for the Agents SDK.

## Poke around

- Reword the triage instructions so that billing questions are not forced to financial aid, rerun, and watch `routed_to_expected_desk` drop on the third thread.
- Add a fourth specialist (say, a campus-IT agent with one tool) to `triageAgent.handoffs`. It appears in the tree with no tracing changes.
- Make `getAidStatus` return an error object and read how the Financial Aid Agent explains it: the tool span holds the raw error, the next `llm` span holds what the model did with it.
- Drop the `groupId` option in `demo.ts` and compare the Threads tab: the traces remain, the conversations disappear.

## Gotchas we hit

**`npm install` fails with `ERESOLVE ... peer zod@"^4.0.0" from @openai/agents@0.23.1`.** The SDK needs zod 4, and a fresh `zod@3` dependency conflicts. Declare `"zod": "^4.0.0"`.

**Trace Input/Output columns are empty.** The Agents SDK's `Trace` object carries no input or output, so nothing fills those columns. The processor copies the first user message and the last answer from the `response` spans: `trace.update({ input: { question }, output: { answer } })`.

**Spans from other traces show up when you verify with the SDK.** `client.searchSpans({ projectName, traceId })` returned spans for the whole project in the version pinned here. Filter client-side: `spans.filter(s => s.traceId === trace.id)`. Also note that a returned trace exposes its id as `.id`, but a live `Trace` object you created holds it at `.data.id`.

## How it's put together

- `src/data.ts` - fictional rooms, aid awards and student records.
- `src/tools.ts` - plain tool logic plus the zod-typed `tool()` wrappers the agents call.
- `src/agents.ts` - triage agent and the three specialists.
- `src/opikProcessor.ts` - the `TracingProcessor` that maps Agents SDK spans to Opik spans (`function` to `tool`, `response` to `llm`, handoffs and agent turns to `general`) and sets thread ids and feedback scores.
- `src/demo.ts` - scripted conversations, Opik setup and flush.
- `tests/tools.test.ts`, `tests/processor.test.ts`, `vitest.config.ts` - offline tests for tools, span mapping, and the processor against a fake client.

---

*built with Opik · inspired by Opik's examples and documentation*
