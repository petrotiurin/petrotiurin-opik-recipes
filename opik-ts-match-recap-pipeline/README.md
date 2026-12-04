# opik-ts-match-recap-pipeline

**Hand-built Opik traces for a three-stage LLM pipeline: no wrapper, every span and token count written by you.**

![Node](https://img.shields.io/badge/node-20%2B-339933?style=flat&logo=nodedotjs&logoColor=white)
![Opik SDK](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)
![OpenAI SDK](https://img.shields.io/badge/openai-6.x-412991?style=flat)

The Dunmore Sunday League (fictional) publishes a short recap after every match. Behind it sits a small pipeline: a box score goes to an LLM for a draft, a deterministic guardrail checks length and format, and a second LLM reviews the tone. Three different kinds of step, and no framework to instrument them for you. If you want one trace per match with a readable tree, priced LLM calls, and quality scores you can filter on, you have to build it yourself with the `opik` TypeScript SDK. This example shows exactly how, and what each call produces in the UI.

## What you'll build

A script that recaps three matches from `data/matches.json`. Each match becomes one trace:

```
match-recap (trace)
  |- build-prompt            general    box score -> chat messages
  |- draft-recap             llm        gpt-4o-mini, usage recorded by hand
  |- length-format-guardrail guardrail  word budget, markdown, team names, score
  |- tone-check              llm        gpt-4.1-mini, JSON verdict on the league voice
```

The OpenAI SDK is called directly, not wrapped with `opik-openai`. The code copies the resolved model name, the provider and the three token counts from each response onto the span, and Opik prices the call from that. When the pipeline finishes, it attaches two feedback scores to the trace (`guardrail-pass` and `tone-fit`) and awaits `flush()`.

The third fixture is a push-notification slot with a 25-word budget, while the drafting prompt only asks for "two to three sentences". The draft overruns, so the guardrail fails on purpose and you can see a failed check in the trace.

## See it in Opik

Open the **opik-ts-match-recap-pipeline** project. The Traces tab lists three `match-recap` traces. Each carries tags (`guardrail-pass` or `guardrail-fail`, plus a `tone-*` tag such as `tone-ok`) and two feedback score columns, `guardrail-pass` and `tone-fit`. In the run behind this README, the Chapel Green FC 2-5 Old Mill Wanderers trace is the odd one out: `guardrail-pass` is 0, `tone-fit` is 0.8 (the tone model liked it), and its tag is `guardrail-fail`. The other two traces score 1 on the guardrail. The tone check is a second opinion, not a substitute for the deterministic check, and here the two disagree.

Open that failed trace. The tree has four spans. `draft-recap` is an `llm` span showing model `gpt-4o-mini-2024-07-18`, 197 prompt tokens, 78 completion tokens and an estimated cost of about $0.00008; `tone-check` shows `gpt-4.1-mini-2025-04-14` at about $0.00014. Both costs are computed by Opik, never by this code. Click `length-format-guardrail` (type `guardrail`): its output reads `passed: false` with the violation "too long: 59 words, budget is 25". `build-prompt` is a plain `general` span. The `guardrail-pass` feedback score on the trace carries the same violation as its reason.

The whole run (three traces, twelve spans) costs under a tenth of a cent. The ratio is the useful number: the tone check costs more than the draft because gpt-4.1-mini is priced above gpt-4o-mini, which you can only see because each LLM call is its own priced span.

## Run it yourself

1. `cd opik-ts-match-recap-pipeline && npm install`
2. `cp .env.example .env` and set `OPENAI_API_KEY` (a repo-root `.env` also works).
3. Point at your Opik. The defaults in `.env.example` match a local install (`OPIK_URL_OVERRIDE=http://localhost:5173/api/`, `OPIK_WORKSPACE=default`). Add `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud.
4. `npm run demo`
5. Open the project named above in Opik.

Offline tests (no keys, no Opik traffic): `OPIK_TRACK_DISABLE=true npm test`. That variable is the SDK's documented switch: with it set, even hand-built traces and spans are not sent. `vitest.config.ts` sets it for you.

## Poke around

- Delete the `await opik.flush()` at the end of `src/main.ts` and rerun. The recaps still print, but the batched traces may never be sent before the process exits. Put it back.
- Remove the `usage` block in `callTracedLlm` (`src/tracing.ts`) and compare the LLM spans: the cost column goes empty.
- Change `maxWords` for the first match in `data/matches.json` to 20 and rerun: a second trace flips to `guardrail-fail`, and you can filter the trace list by that tag.
- Change `type: "guardrail"` on the guardrail span to `"general"` and compare how the span is typed in the trace tree.

## Gotchas we hit

**Cost is empty on an `llm` span.** Opik prices a span from its `model`, `provider` and `usage`. A hand-built span has none of them unless you set them. Copy them from the response: `span.update({ model: response.model, provider: "openai", usage: { prompt_tokens, completion_tokens, total_tokens } })`. Use the OpenAI-style key names; they are what the pricing lookup reads.

**`trace.data.id`, not `trace.id`.** The `Trace` and `Span` objects keep the saved entity under `.data`, so `trace.id` is `undefined` in TypeScript. Read `trace.data.id` when you need the id (for example to delete or look the trace up later).

**Feedback scores seem to vanish in a short script.** `trace.score()` (like `logTracesFeedbackScores`) returns `void`: it only queues the write, so there is nothing to await on the call. In a script, await `opik.flush()` after the last score and after `trace.end()`; the demo does this once at the end of `main()`.

## How it's put together

- `src/main.ts`: loads env, runs the three matches, prints results, flushes.
- `src/pipeline.ts`: the three-stage pipeline and where each span is opened and closed.
- `src/stages.ts`: prompts, the deterministic guardrail and the tone-JSON parser (no Opik code).
- `src/tracing.ts`: Opik client, root trace, hand-built `llm` span with usage, feedback scores.
- `src/openai-client.ts`: plain OpenAI chat call behind a small interface.
- `src/types.ts`: shared types.
- `data/matches.json`: three fictional box scores, one with a deliberately tight word budget.
- `tests/recap.test.ts`: guardrail, prompt and parser tests, plus traced functions run with tracking disabled and a stubbed model.
- `vitest.config.ts`: disables Opik tracking for tests.

*built with Opik · inspired by Opik's examples and documentation*
