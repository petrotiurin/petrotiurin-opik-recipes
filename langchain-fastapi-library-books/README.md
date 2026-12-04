# langchain-fastapi-library-books

*A library-catalogue chatbot where every patron conversation shows up in Opik as one readable thread.*

![Python](https://img.shields.io/badge/python-3.12%2B-3776ab?style=flat&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-HTTP%20API-009688?style=flat&logo=fastapi&logoColor=white)
![Opik](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)

A chat endpoint sees one HTTP request at a time. A patron asking the library bot for "a cozy mystery by the sea", then "is that one on the shelf?", then "anything shorter?" produces three unrelated log entries, and the second question makes no sense without the first. This example shows how to keep those turns together: an Opik thread per patron, with each turn's input and output being the plain sentences the patron and the bot exchanged.

## What you'll build

A FastAPI service for the (fictional) Harbourgate Public Library. `POST /chat` takes `{message, session_id}`, searches a 16-book catalogue in `data/catalogue.json`, and asks `gpt-4o-mini` to recommend from the matches it found. Each session remembers earlier turns, and earlier patron messages are folded into the catalogue search so a vague follow-up still carries the topic.

The LangChain chain is deliberately string-in, string-out: `retrieve -> prompt -> model -> parser`. The root run receives the patron's sentence and returns the bot's sentence. Retrieval is a plain Python function wrapped in `@opik.track(type="tool")`, so what the model was shown is its own span. `session_id` is passed to `OpikTracer` as `thread_id`.

`uv run demo.py` starts the API on port 5410 in-process, plays two scripted three-turn conversations over HTTP, flushes Opik, and shuts the server down.

## See it in Opik

Open the **langchain-fastapi-library-books** project. Under **Threads** there are two rows, `patron-cozy-mystery` and `patron-weekend-reads`, each with 6 messages (3 patron turns, 3 bot replies). Open one and it reads as a chat: "Is that one on the shelf right now?" followed by the bot's answer, no JSON to expand.

The **Traces** tab has 6 traces named `library-chat-turn`. Open one and the tree has five spans under it: `retrieve` (a general span), `search_catalogue` (type `tool`, nested under `retrieve`), `ChatPromptTemplate`, `ChatOpenAI` (type `llm`, model `gpt-4o-mini-2024-07-18`, roughly 300-450 prompt tokens and about $0.00009 per turn) and `StrOutputParser`.

Click the `search_catalogue` span to see the query (all the patron's messages so far, joined) and the books returned. This is where you diagnose a bad answer: for "anything short from a different author?" the search returns *Quiet Gears*, a science-fiction novel, so the bot recommends it. The model followed the retrieval; the retrieval was the weak part.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and have an Opik instance reachable (local default: `http://localhost:5173/api/`, workspace `default`).
2. `cp .env.example .env` and set `OPENAI_API_KEY`. Set `OPIK_URL_OVERRIDE` / `OPIK_WORKSPACE` if yours differ, and `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud.
3. `uv run demo.py` (about 40 seconds, under a cent in model costs).
4. Open the project above in Opik and look at Threads, then Traces.

To use the API on its own: `uv run uvicorn --factory library_chat.api:create_app --port 5410`, then `curl -X POST localhost:5410/chat -H 'content-type: application/json' -d '{"message":"funny family books","session_id":"me"}'`.

## Poke around

- Reuse a `session_id` in a second `curl` call and the new turn joins the existing thread; change it and a new thread appears.
- Remove `thread_id=session_id` in `library_chat/service.py`: the traces still arrive but the Threads tab is empty, since nothing ties turns together.
- Edit `data/catalogue.json` (change a `status`, add a book) and ask about it; check `search_catalogue` to see whether it was retrieved.
- Make `retrieval_query` use only the current message and re-run: follow-ups like "anything short?" lose their topic, visible in the tool span's query.

## Gotchas we hit

**`TypeError: get_logger() takes 1 positional argument but 3 positional arguments ... were given` on every FastAPI request.** With a fresh resolve, FastAPI's built-in telemetry (fastapi 0.164) calls the OpenTelemetry logs API with arguments that `opentelemetry-api` 1.46 no longer accepts. `fastapi.testclient` and real servers both fail. Pin the API below 1.46 in `pyproject.toml`: `"opentelemetry-api<1.46"`.

**Spans labelled `tool` that are not tools.** `ChatPromptTemplate` shows up with type `tool` in the span list. That is how the LangChain tracer typed it in this version; only `search_catalogue` is a real tool call. Filter on the span name, not the type, if you want just retrieval.

## How it's put together

- `demo.py`: boots uvicorn on port 5410 in a thread, runs the two scripted conversations, flushes Opik.
- `library_chat/api.py`: FastAPI app factory with `/chat` and `/health`.
- `library_chat/service.py`: per-session history, the string-in/string-out chain, `OpikTracer` with `thread_id`.
- `library_chat/catalogue.py`: catalogue loading, keyword scoring, and the `@track(type="tool")` search.
- `data/catalogue.json`: the fictional catalogue.
- `tests/test_chat.py`: offline tests with a fake model and tracking disabled (ranking, empty results, history, endpoint, including calling the tracked search).

Run the tests with `env -u OPENAI_API_KEY OPIK_TRACK_DISABLE=true uv run pytest`.

---

*built with Opik · inspired by Opik's examples and documentation*
