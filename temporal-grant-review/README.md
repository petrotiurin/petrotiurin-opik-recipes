# temporal-grant-review

**One grant application, one Opik trace, even though two OS processes touched it.**

![Node](https://img.shields.io/badge/node-20.3%2B-5FA04E?style=flat&logo=nodedotjs&logoColor=white)
![Temporal](https://img.shields.io/badge/Temporal-TypeScript_SDK-000000?style=flat)
![OpenAI](https://img.shields.io/badge/openai-6%2B-412991?style=flat&logo=openai&logoColor=white)
![Opik](https://img.shields.io/badge/Opik-OTel_ingestion-2f54eb?style=flat)

A small community fund reviews grant applications in three steps: screen eligibility, score the proposal against a rubric with an LLM, and draft a decision letter. Temporal makes that sequence durable: each step is an activity that is persisted and retried. The cost is that no single process sees the whole story. A client starts the review, a worker on another machine runs it, and a retried step looks like a blip in two separate log streams. This example shows how to get it back as one Opik trace, including the failed attempt.

> Opik's TypeScript SDK has no distributed-tracing API, so this example uses Opik's OpenTelemetry ingestion with Temporal's official OTel interceptors instead of the `opik` package. The trace context travels inside Temporal's own headers.

## What you'll build

A `reviewApplication` workflow over three fictional applications in `data/applications.json` (a tool-library repair cart, an under-planned outdoor cinema, and a for-profit loyalty app):

1. `screenEligibility` applies hard rules (registered nonprofit, service area, 10,000 cap). It **throws on its first attempt** to mimic a flaky charity-registry lookup; Temporal retries it after about a second.
2. `scoreApplication` asks `gpt-4o-mini` for 0-5 scores on four rubric criteria. Code, not the model, computes the weighted 0-100 total and the fund / waitlist / decline decision. Skipped when screening fails.
3. A durable 2-second timer stands in for a panel cooling-off period.
4. `draftDecisionLetter` writes the letter from the decision and the reasons.

The client process starts the workflow under its own root span; the worker process runs everything else. Each process exports OTLP spans to Opik with the same project name.

## See it in Opik

Open the `temporal-grant-review` project. Three traces appear, named `review:GR-2041`, `review:GR-2042` and `review:GR-2043`, each 6-9 seconds long. Open `review:GR-2041` (fund, score 84): 12 spans in one tree. `StartWorkflow:reviewApplication` is the client's; `RunWorkflow:reviewApplication` and everything under it come from the worker (the span metadata carries `service.name` of `grant-client` or `grant-worker`, so you can tell the processes apart).

Under `StartActivity:screenEligibility` there are **two** `RunActivity:screenEligibility` spans. The first has `error_info` set with "Charity registry unavailable: connection reset" and a stack trace; the second is clean. That pair is the retry, visible without joining any logs. `score-application` and `draft-decision-letter` are typed `llm` spans carrying the prompt, the JSON response, model `gpt-4o-mini-2024-07-18` and token usage; this trace costs about $0.00028 in total. The ineligible application `review:GR-2043` has 9 spans and no scoring call: it was declined at screening ("not a registered nonprofit; request exceeds the 10000 cap") and still cost $0.00008 for the letter.

The trace-level output of each trace is the full result (scores, total, decision, letter), because the client records it on the root span.

## Run it yourself

No Temporal CLI or Docker needed: the demo starts a local dev server from the `@temporalio/testing` npm package (it downloads the server binary on first run).

1. `cd temporal-grant-review && npm install`
2. Copy `.env.example` to `.env` (or use a repo-root `.env`) and set `OPENAI_API_KEY`. Defaults point at a local Opik (`OPIK_URL_OVERRIDE=http://localhost:5173/api/`, `OPIK_WORKSPACE=default`); set `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud.
3. `npm run demo`. It starts the server, spawns the worker as a separate process, reviews all three applications, then flushes both processes and exits (about 30 seconds). Set `TEMPORAL_DEV_PORT` if 7233 is taken.
4. Open the `temporal-grant-review` project in Opik.

Against your own Temporal server: `TEMPORAL_ADDRESS=host:7233 npm run worker`, then start `reviewApplication` from a client that installs `OpenTelemetryWorkflowClientInterceptor` (see `src/demo.ts`).

The worker prints a long "Activity failed" warning for the planned first-attempt error. That is Temporal's own log of the retry, not a problem.

## Poke around

- Change `attempt === 1` to `attempt <= 3` in `src/activities.ts`: the trace now holds three red `RunActivity:screenEligibility` spans before the green one.
- Set `OPIK_PROJECT_NAME` to another name and rerun: both processes inherit it, so the traces move together.
- Tighten the rubric weights or the `decide` thresholds in `src/rubric.ts` and see which application changes decision.
- Edit the third application so it passes screening and watch a scoring span appear in its trace.

## Gotchas we hit

**The worker's spans never show up, or the last trace is missing its root.** Cause: OTLP spans are batched in memory and each process must flush its own. Fix: `await provider.shutdown()` in the client, and stop the worker with SIGINT so `worker.run()` returns and `provider.shutdown()` runs (`src/worker.ts`).

**LLM spans show as `general` with no cost.** Cause: Opik only types a span as `llm` and prices it when the `gen_ai.*` attributes (`gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`) are set. Fix: set them from `response.usage` as in `src/llm.ts`.

**Half the trace lands in the wrong project.** Cause: both processes need the same `projectName` OTLP header; the client and worker build their exporter from one function in `src/otel.ts` for that reason.

## How it's put together

- `src/demo.ts`: dev server, spawned worker, client runs, flush and shutdown.
- `src/worker.ts`: worker with OTel interceptors and workflow-span sink.
- `src/workflows.ts`: the durable `reviewApplication` workflow.
- `src/activities.ts`: the three activities and the deliberate transient failure.
- `src/llm.ts`: the OpenAI call wrapped in an OTel span with `gen_ai.*` attributes.
- `src/rubric.ts`: eligibility rules, weights, score aggregation, decision thresholds.
- `src/workflow-interceptors.ts`: sandbox interceptors that propagate trace context.
- `src/otel.ts`: OTLP exporter pointed at Opik, shared by both processes.
- `src/shared.ts`, `src/env.ts`: types, task queue name, `.env` loading.
- `data/applications.json`: three fictional applications.
- `tests/rubric.test.ts`: offline tests for rules, scoring and the traced wrapper (`npm test`; with no tracer provider registered, OpenTelemetry is a no-op, or set `OTEL_SDK_DISABLED=true`).

---

*built with Opik · inspired by Opik's examples and documentation*
