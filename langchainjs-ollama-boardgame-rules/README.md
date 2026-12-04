# langchainjs-ollama-boardgame-rules

*Ask a rulebook a question, entirely offline, and see in Opik which half of the pipeline got it wrong.*

![Node](https://img.shields.io/badge/node-20%2B-339933?style=flat&logo=nodedotjs&logoColor=white)
![LangChain.js](https://img.shields.io/badge/LangChain.js-1.x-1C3C3C?style=flat)
![Ollama](https://img.shields.io/badge/Ollama-llama3.2%3A1b-grey?style=flat)
[![Opik](https://img.shields.io/badge/Opik-2.4.7-2f54eb?style=flat)](https://github.com/comet-ml/opik)

A table is set, someone says "wait, can two thieves be Spotted at once?", and
nobody wants to flip through the rulebook. A small local model can answer that
for you, but a 1B-parameter model is wrong in two very different ways: it can
fetch the wrong page, or fetch the right page and ignore it. From the answer
alone the two look identical. This project is a rules referee for three
fictional games that runs entirely on your machine, with traces in Opik that
tell the failures apart.

## What you'll build

A LangChain.js retrieval chain over three short rulebooks in `data/rules/`:
Lantern Heist (a heist race), Tidewater Merchants (trading with a tide track)
and Moss & Mushroom (a foraging card game). Each has setup, turn order,
special rules and edge-case rulings. `nomic-embed-text` embeds the chunks into
an in-memory vector store, `llama3.2:1b` answers from the top 3 chunks, and
both models are served by Ollama. No model-provider key is used anywhere in
the app, so the only network traffic is to localhost: Ollama, and Opik.

The `demo` command asks five questions: four with answers in the rulebooks
and one about a game that doesn't exist. After each answer it prints which
chunks were retrieved and a verdict that says whether retrieval or generation
fell short.

## See it in Opik

Open the project `langchainjs-ollama-boardgame-rules`. A clean demo run
leaves 5 traces, all named `ask_boardgame_rules`, one per question. Metadata
on each carries `expected_chunk`, the rulebook section that holds the answer
(`null` for the Chess Royale question), so you can filter on it.

Open the trace for "Can I sell goods at a port without an anchor when the tide
is Low in Tidewater Merchants?". The tree holds:

- a `VectorStoreRetriever` span of type `tool`: input is the question, output
  is three documents, the first being `[Tidewater Merchants] ## Tide rules`.
  The right rule was fetched.
- a `ChatPromptTemplate` span with the prompt filled in.
- a `ChatOllama` span of type `llm` with model `llama3.2:1b`, about 450 prompt
  tokens and 9 completion tokens. Its output is "The rulebooks don't cover
  that."

That combination is the point: the retriever span proves the answer was
sitting in the prompt, so the fault is the model's, not the chunking. The
same happens for the Moss & Mushroom Toadstool question. For contrast, the
Chess Royale trace shows a retriever span full of unrelated chunks and the
same refusal, which this time is correct. Token counts are on the `ChatOllama`
spans, but cost stays empty: Opik has no price for a local model.

## Run it yourself

You need Node 20+, Ollama, and an Opik instance (local or cloud).

1. Start Ollama and pull the two models. Native install: `ollama serve` (or
   the desktop app), then `ollama pull llama3.2:1b && ollama pull nomic-embed-text`.
   Docker: `docker run -d -v ollama:/root/.ollama -p 11434:11434 --name ollama ollama/ollama`
   then `docker exec ollama ollama pull llama3.2:1b` and the same for
   `nomic-embed-text`. About 1.6 GB in total.
2. `cp .env.example .env`. Defaults point at Ollama on `localhost:11434` and a
   local Opik at `http://localhost:5173/api/`, workspace `default`. Set
   `OPIK_API_KEY` only for an authenticated deployment such as Opik Cloud.
3. `npm install`
4. `npm run demo` (about 15 seconds once the models are loaded; the first run is slower).
5. Ask your own: `npm run ask -- "Can I Dim after I draw a Guard card?"`
6. Offline tests, no Ollama or Opik needed: `OPIK_TRACK_DISABLE=true npm test`

## Poke around

- Raise `topK` in `src/config.ts` to 5. Does the model still decline the
  Tide rules question, or was it confused by too few excerpts?
- Swap `CHAT_MODEL` in `.env` for `llama3.2:3b` or `qwen2.5:3b` (pull it
  first) and compare the `ChatOllama` spans for the same two questions.
- Rewrite the prompt in `src/chain.ts` to quote the excerpt before answering
  and see whether the generation misses disappear.
- Edit a rule in `data/rules/` (say Lantern Heist's two actions to three) and
  re-run: the retriever span shows the edited chunk and the answer follows it.

## Gotchas we hit

**`npm install` fails with `ERESOLVE unable to resolve dependency tree` when adding `opik` and `opik-langchain`.**
`opik-langchain@2.4.7` declares a peer dependency on `opik@^1.8.75`, which the
current `opik@2.4.7` doesn't satisfy. Force one shared `opik` in `package.json`:

```json
"overrides": { "opik-langchain": { "opik": "$opik" } }
```

**`cost` is empty on the `ChatOllama` span.** Tokens are recorded, but a
local model has no entry in Opik's price table, so there is nothing to
multiply. This is expected: with Ollama the value of tracing is the
retriever and prompt visibility, not spend.

**Retrieval shows up as a `tool` span only if you pass a real retriever.**
`store.asRetriever(k)` is reported by `OpikCallbackHandler` as a `tool` span
named `VectorStoreRetriever`. If you wrap the search in a plain
`RunnableLambda` it is logged as a `general` span named `RunnableLambda`
instead, which is easy to miss in a long tree. Use `asRetriever`, and forward
the run `config` (the callbacks) to every inner `invoke`, as `src/chain.ts`
does, or those steps vanish from the trace.

## How it's put together

- `src/config.ts`: loads `.env`, model names, chunk size, `topK`.
- `src/loader.ts`: reads the rulebooks and splits them along markdown headings.
- `src/store.ts`: Ollama embeddings plus the in-memory vector store.
- `src/chain.ts`: prompt, `ChatOllama`, and the chain returning `{ answer, sources }`.
- `src/tracing.ts`: the Opik callback handler, project name and flush.
- `src/questions.ts`: the demo questions and the retrieval-versus-generation verdict.
- `src/cli.ts`: `demo` and `ask` commands.
- `data/rules/`: the three fictional rulebooks.
- `tests/rag.test.ts`: vitest, offline: loading and splitting, labels, verdicts, and the chain with a fake model and `OPIK_TRACK_DISABLE=true`.

---

*built with Opik · inspired by Opik's examples and documentation*
