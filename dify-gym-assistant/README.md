# dify-gym-assistant

*A front-desk bot built by clicking, traced by flipping one switch.*

![Dify](https://img.shields.io/badge/Dify-1.17.1-1C64F2?style=flat)
![Model](https://img.shields.io/badge/model-gpt--4o--mini-412991?style=flat&logo=openai&logoColor=white)
![Opik](https://img.shields.io/badge/Opik-native%20tracing-2f54eb?style=flat)

Some LLM apps have no source code to instrument. A studio manager pastes the membership rules into a Dify app, picks a model, and ships a chat widget. This example shows that such an app can still be fully observable: Dify has Opik built in, and here it is switched on headlessly, through Dify's own console API, so the whole thing is reproducible with two commands.

## What you'll build

A self-hosted Dify 1.17.1 stack (compose files vendored in `dify-docker/`) running **Iron & Bloom Gym Assistant**, a chat app for a fictional boutique studio. Its only "code" is a system prompt holding the studio guide: three membership tiers, freezing rules, the weekly class timetable, and booking and cancellation rules. Anything outside the guide (refunds, injuries) is redirected to the front desk.

`setup.sh` starts the stack and `configure_dify.py` does what you would otherwise click through: create the admin, install the OpenAI plugin, store the key, import the app from a committed DSL file, write the Opik tracing config, and mint a service API key. `demo.sh` then plays five member questions through Dify's service API, in one conversation.

```
member question -> Dify service API -> gpt-4o-mini -> answer
                        |
                        +-> Opik: message trace + llm span (prompt, answer, token usage)
```

## See it in Opik

Open the **dify-gym-assistant** project. After one run it holds 6 traces: five named `message` (one per question) and one `generate_conversation_name`, a housekeeping call Dify makes on its own to title the chat. Platform-level tracing catches calls you did not know your platform was making.

Open a `message` trace and its `llm` span. The input is the full prompt Dify assembled: the studio guide as the system message plus the conversation so far. The output is the answer. The span carries token usage, and you can watch the prompt grow turn by turn: 564, 642, 703, 766, then 827 prompt tokens, against only 27 to 53 completion tokens. In a chat app the resent history is the quiet cost driver, and here it is one column.

All five turns share one thread id (Dify's conversation id), so the **Threads** tab shows them as a single transcript. Trace metadata includes the Dify app, message and conversation ids and the end-user name (`demo-member`), so a bad answer can be traced back to its exact conversation.

One honest gap: the `llm` span carries no model or provider fields (Dify puts `ls_model_name: gpt-4o-mini` in metadata only), so Opik shows token counts but no estimated cost.

## Run it yourself

1. Have Docker running, then `cp .env.example .env` and set `OPENAI_API_KEY`. Point Opik at your install with `OPIK_URL_OVERRIDE` (default `http://localhost:5173/api/`) and `OPIK_WORKSPACE` (default `default`); add `OPIK_API_KEY` only for authenticated deployments such as Opik Cloud. Variables already exported in your shell win over `.env`.
2. `./setup.sh` starts Dify on `http://localhost:5430` and configures it (the first run pulls the images; allow several minutes).
3. `./demo.sh` asks the five questions.
4. `uv run --with opik python verify.py` reads the project back and checks the traces, threads and usage described above.

Clean up with `docker compose -p ironbloom-dify -f dify-docker/docker-compose.yaml -f dify-docker/docker-compose.opik.yaml --project-directory dify-docker down -v`. The Dify login is `admin@ironbloom.example` / `IronBloomDemo2026`, a throwaway local account; override it in `.env` on a shared machine.

## Poke around

- Edit the studio guide in the Dify studio (the system prompt), ask the same question again in the chat preview, and compare the two traces in Opik.
- Ask something the guide does not cover ("do you sell protein bars?") and check the trace shows a redirect to the desk rather than an invented answer.
- Change the model in `app/ironbloom-gym-assistant.yml` to `gpt-4o`, delete the app in Dify, and re-run `./setup.sh`; compare tokens and latency per turn.
- Switch off "Tracing app performance" in the app's Monitoring panel and send a message: the integration is that one toggle, so nothing new should arrive in Opik.

## Gotchas we hit

**The trace config saves fine, the demo answers, but the Opik project stays empty (or never appears).** Dify's Opik SDK sends nothing until its background health probe succeeds, and the probe GETs `/is-alive/ping` at the *root* of the host. Pointing Dify at `http://host.docker.internal:<port>/...` failed that probe (HTTP 403) on an Opik install fronted by a proxy that only accepts `localhost`/IP-style host names, so every message was held back. A manual `flush()` from inside the container worked, which is how we found it. Fix: give the Dify containers a `*.localhost` alias for the host, as `dify-docker/docker-compose.opik.yaml` does (`extra_hosts: ["opik-host.localhost:host-gateway"]`), and use `http://opik-host.localhost:<port>/<api path>/` as the Opik URL. `configure_dify.py` does this rewrite for you whenever `OPIK_URL_OVERRIDE` points at `localhost` (inside Dify's containers a bare `localhost` would be the container itself).

**The `llm` span shows tokens but cost is empty.** Dify logs the span without `model` or `provider`, so Opik cannot look up a price. The model name is only in metadata (`ls_model_name`). There is no setting on the Dify side; compute cost from the usage numbers, or accept token counts as the signal.

## How it's put together

- `setup.sh` - idempotent entry point: compose up (with the Opik overlay), then the configurator.
- `configure_dify.py` - everything the Dify UI does, via the console API: admin, OpenAI plugin and credential, app import, Opik tracing config and toggle, service API key. Standard library only.
- `demo.sh` - five member questions through the service API, one conversation, printing Dify's own token counts.
- `verify.py` - reads the Opik project back and checks turns, thread grouping, prompt capture and token usage.
- `app/ironbloom-gym-assistant.yml` - the app as Dify DSL: prompt, model, settings.
- `dify-docker/` - Dify 1.17.1's official compose file and config, vendored so the stack is pinned, plus `docker-compose.opik.yaml` (the host alias). `setup.sh` creates `dify-docker/.env` on first run and trims the stack to what this app needs.
- `.env.example` - the keys and optional overrides.

There are no offline unit tests: the app is configuration, and the check that matters is `verify.py` against a live Opik.

---

*built with Opik · inspired by Opik's examples and documentation*
