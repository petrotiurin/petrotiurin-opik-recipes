# openai-ts-energy-coach

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat&logo=typescript&logoColor=white)
![OpenAI SDK](https://img.shields.io/badge/openai-6.x-412991?style=flat&logo=openai&logoColor=white)
![Opik](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)

**A home-energy coach you chat with over several turns, traced so each conversation is one thread with a price tag per answer.**

A chat feature talks in conversations, but an LLM provider only sees requests. Log each request on its own and a household's three questions about the tumble dryer become three unrelated rows, with no way to ask "what did this conversation cost?" or "did the user like it?". This example shows the small amount of wiring that fixes that.

## What you'll build

"Wattson" is a coach for two fictional households (a family on a flat tariff, a single EV owner on a night tariff). Their profiles, a tariff sheet and an appliance list live in `data/`. Wattson is built straight on the OpenAI SDK with `gpt-4o-mini`. It never does price maths itself: it calls an `estimate_running_cost` tool, so one user turn is often two completions (ask for the tool, then answer).

Per turn the app opens an Opik trace tagged with the conversation's `threadId`, wraps the OpenAI client with `opik-openai`, logs the tool call as a `tool` span, and at the end logs a `user-satisfaction` feedback score and reads each turn's cost back from Opik.

## See it in Opik

Open the **openai-ts-energy-coach** project.

- **Traces tab**: six traces named `coach-turn`, three per conversation. Each carries the household in its metadata. Opik prices them at roughly $0.00024 to $0.00043 each; the longest turn is the third laundry question, because every turn re-sends the whole history.
- **Threads tab**: two threads, `okafor-laundry-habits` and `ines-ev-charging`, each with three turns that read as a chat transcript.
- **Inside one trace**: one or two `coach-completion` llm spans (model `gpt-4o-mini-2024-07-18`, around 1,000 tokens in the example span I inspected, with a cost) and, when the model asked for it, an `estimate_running_cost` tool span showing the arguments and the computed euros. The run produces 22 spans in total: 13 llm, 9 tool.
- **Feedback**: the final trace of `ines-ev-charging` has `user-satisfaction = 1`, with a reason.

The terminal prints the same per-turn costs at the end (about $0.0009 per conversation, under $0.002 for the whole run).

## Run it yourself

1. `cd openai-ts-energy-coach && npm install`
2. `cp .env.example .env` and set `OPENAI_API_KEY`. A repo-root `.env` also works. Opik defaults to a local install (`OPIK_URL_OVERRIDE=http://localhost:5173/api/`, `OPIK_WORKSPACE=default`); set `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud.
3. `npm run demo`
4. Open the project above in Opik and look at Traces, then Threads.
5. Offline tests: `OPIK_TRACK_DISABLE=true npm test`. No keys needed.

## Poke around

- `npm run dev` starts an interactive chat; it becomes a new thread while you type. Type a few turns and compare per-turn cost as the history grows.
- Remove `threadId` in `src/coach.ts` and re-run: the Threads tab stops showing the conversations.
- Change the `value` of the feedback score to `0` in `src/main.ts` and sort the trace table by `user-satisfaction`.
- Swap `MODEL` for `gpt-4.1-mini` and compare cost per turn.

## Gotchas we hit

**`ERESOLVE ... peer opik@"^1.8.61" from opik-openai@2.4.7` on `npm install`.** The `opik-openai` package declares a stale peer range, while the current `opik` is 2.x. Tell npm to use your `opik` for it in `package.json`:

```json
"overrides": { "opik-openai": { "opik": "$opik" } }
```

`opik-openai` also needs `openai@^6` (older docs show v4).

**`trace.id` is `undefined`.** A `Trace` object keeps its id under `trace.data.id`; use that for feedback scores.

**The feedback score never appears.** `client.logTracesFeedbackScores([...])` returns `void` and is batched. Call `await client.flush()` before the process exits, and flush once before it so the trace exists server-side.

**The project is empty after a short script.** Traces are sent in the background. End the script with `await client.flush()`.

## How it's put together

- `src/main.ts`: Opik client and project name, the two scripted conversations, feedback score, cost readout, `--interactive` mode.
- `src/coach.ts`: system prompt, tool definition and `EnergyCoach` (message history, one trace per turn, llm and tool spans).
- `src/data.ts`: loads `data/` and prices an appliance on a plan.
- `src/report.ts`: reads per-turn cost back from Opik and formats it.
- `data/`: households, tariff plans, appliance power draw (all fictional).
- `tests/coach.test.ts`: vitest, offline: cost maths, prompt contents, the tool loop with a stubbed model and tracking disabled, cost table.

---

*built with Opik · inspired by Opik's examples and documentation*
