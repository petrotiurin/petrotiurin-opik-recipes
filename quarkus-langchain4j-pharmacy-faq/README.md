<div align="center">

# Pharmacy FAQ bot on Quarkus + LangChain4j

**`quarkus-langchain4j-pharmacy-faq`**

*A Java RAG service whose every answer shows up in Opik as an `llm` span, prompt and all.*

![Java](https://img.shields.io/badge/java-21%2B-ED8B00?style=flat&logo=openjdk&logoColor=white)
![Quarkus](https://img.shields.io/badge/quarkus-4.0-4695EB?style=flat&logo=quarkus&logoColor=white)
![quarkus-langchain4j](https://img.shields.io/badge/quarkus--langchain4j-2.0-4695EB?style=flat)
[![Opik](https://img.shields.io/badge/Opik-OpenTelemetry-2f54eb?style=flat)](https://github.com/comet-ml/opik)

</div>

---

Java has no Opik SDK, and you do not need one. Quarkus ships OpenTelemetry, the
`quarkus-langchain4j` extension emits GenAI spans for every model call, and Opik
accepts OTLP over HTTP. The catch is in the defaults: out of the box the export goes
to the wrong place, over the wrong protocol, for only a tenth of your requests, and
with the prompt and completion text left off. This example is a small service that
gets all of that right, so you can watch real traces arrive with content, token usage
and cost.

The use case is a FAQ bot for **Larkspur Community Pharmacy** (fictional). Customers
ask about dosing schedules, storage, and which interactions to raise with a pharmacist.
It answers only from four handouts and always closes with a "not medical advice"
sentence. Because the topic is health, the trace matters: when an answer looks off, you
want to see exactly which handout text the model was given.

## What you'll build

- A Quarkus REST service with `GET /ask?q=...`.
- `docs/` holds four short fictional handouts. At startup they are split into
  ~700-character chunks and embedded (`text-embedding-3-small`) into an in-memory store.
- `PharmacyAssistant` is a `@RegisterAiService` on `gpt-4o-mini`. A retrieval augmenter
  injects the top 3 chunks into each prompt; the system prompt demands "say you don't
  know" when the handouts are silent and forbids individual dosing advice.
- `./run.sh` builds, starts the app, asks five scripted questions, prints the answers and
  shuts down. One of the questions (warfarin and cranberry juice) is deliberately not
  covered by the handouts.

## See it in Opik

Open the project **`quarkus-langchain4j-pharmacy-faq`**. After one run it holds 6 traces:
five `GET /ask` traces (one per question) and one `POST /embeddings` trace from the
startup indexing.

Open any `GET /ask` trace. It has five spans: the HTTP server span, the
`langchain4j.aiservices.PharmacyAssistant.ask` span for the AI service call, two
`POST /embeddings` spans for embedding the question, and a `completion gpt-4o-mini` span
of type **llm**. Click the llm span:

- **Input** shows `gen_ai.prompt`: the system prompt, then the question and the retrieved
  handout excerpts, exactly as OpenAI received them. For the warfarin question you can see
  that the retrieved chunks are the interactions and dosing handouts, none of which
  mentions warfarin, which is why the answer says it has no information.
- **Output** shows `gen_ai.completion`, including the closing "not medical advice" line.
- **Usage** is filled in (e.g. 518 prompt + 67 completion = 585 tokens), the model is
  `gpt-4o-mini-2024-07-18`, the provider is `openai`, and the estimated cost is computed
  by Opik (about $0.00012 for that call, about $0.0007 for the whole run). No provider
  attribute had to be added by hand: the span already carries what Opik needs to price it.

Two limits to know about: the retrieval step shows up only as embedding HTTP spans, not
as a span listing the chunks (they are visible inside the prompt instead), and the trace
root is the HTTP request, so the trace-level input is request metadata rather than the
question text.

## Run it yourself

1. Install JDK 21+ and Maven 3.9+.
2. `cp .env.example .env` (or use a repo-root `.env`) and set `OPENAI_API_KEY`.
3. Point at your Opik: `OPIK_URL_OVERRIDE` (default `http://localhost:5173/api/`),
   `OPIK_WORKSPACE` (default `default`), and `OPIK_API_KEY` only if your deployment needs
   one (e.g. Opik Cloud).
4. `./run.sh` -- about 40 seconds including the build. Use `PORT=5425 ./run.sh` to change
   the port (default 5420).
5. Open the project `quarkus-langchain4j-pharmacy-faq` in Opik.

`./run.sh serve` keeps the service up so you can `curl --get --data-urlencode "q=..." localhost:5420/ask`.

## Poke around

- Set `quarkus.langchain4j.tracing.include-prompt=false` and `include-completion=false`
  (or the env vars `QUARKUS_LANGCHAIN4J_TRACING_INCLUDE_PROMPT=false` /
  `..._INCLUDE_COMPLETION=false`) and rerun: the llm spans keep usage and cost but input
  and output go empty.
- Change `maxResults(3)` to `1` in `PharmacyRetrieval` and re-ask the paracetamol question;
  compare the prompt in the llm span and the token count.
- Ask for a dose ("how many tablets should I take?") and check that the answer refuses and
  still ends with the disclaimer.
- Swap `gpt-4o-mini` for another OpenAI model in `application.properties` and see the
  model and cost columns change.

## Gotchas we hit

**Nothing arrives in Opik and there is no error.** Quarkus's default sampler for the prod
profile keeps about 10% of traces, so a handful of requests can all be dropped.
Fix: `quarkus.otel.traces.sampler=always_on`.

**Still nothing, and the exporter is silent.** Quarkus appends `/v1/traces` to the
configured OTLP endpoint (we saw `.../otel/v1/traces/v1/traces` on the wire). Set the
endpoint to Opik's base, `quarkus.otel.exporter.otlp.traces.endpoint=<OPIK_URL>v1/private/otel`.
Also set `quarkus.otel.exporter.otlp.traces.protocol=http/protobuf` since Opik's endpoint
is HTTP and Quarkus defaults to gRPC, and send `Comet-Workspace`, `projectName` and (if
needed) `Authorization` through `quarkus.otel.exporter.otlp.traces.headers`.

**The llm span has usage and cost but input and output are empty.** Quarkus LangChain4j
does not put prompt or completion text on spans by default. Fix:
`quarkus.langchain4j.tracing.include-prompt=true` and `include-completion=true`.

**`TemplateException: Key "question" not found ... {question}`** on a one-parameter AI
service. Quarkus binds a single unnamed argument as `{it}`, not by its name. Annotate
it: `ask(@V("question") String question)`.

**`Connection refused: localhost:4318` warnings.** Metrics and logs are exported over OTLP
too and default to a local collector. Only traces go to Opik here, so set
`quarkus.otel.metrics.enabled=false` and `quarkus.otel.logs.enabled=false`.

## How it's put together

- `pom.xml` -- Quarkus 4.0.1 and quarkus-langchain4j 2.0.0 BOMs; REST, OpenAI,
  LangChain4j core (splitter, in-memory store) and `quarkus-opentelemetry`. No Opik dependency.
- `src/main/resources/application.properties` -- models, the OTLP-to-Opik export and the
  prompt/completion tracing flags.
- `src/main/java/com/example/pharmacy/PharmacyAssistant.java` -- the AI service and its system prompt.
- `.../PharmacyRetrieval.java` -- top-3 embedding retriever wired into the service.
- `.../DocsIndexer.java` -- splits and embeds `docs/` into the in-memory store at startup.
- `.../AskResource.java` -- the `/ask` endpoint.
- `docs/` -- four fictional pharmacy handouts.
- `run.sh` -- build, start, ask five questions, shut down. Java example: no offline tests.

---

*built with Opik · inspired by Opik's examples and documentation*
