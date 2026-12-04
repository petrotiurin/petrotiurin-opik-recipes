# n8n-food-bank-volunteers

**Screen volunteer sign-ups with an LLM node in n8n, and see every prompt and verdict in Opik without adding a single node or line of code.**

![n8n](https://img.shields.io/badge/n8n-2.41.7-ea4b71) ![model](https://img.shields.io/badge/model-gpt--4o--mini-10a37f) ![setup](https://img.shields.io/badge/setup-docker%20compose-blue)

A fictional food bank, Greenfield Community Food Bank, gets volunteer sign-ups from a web form. Each shift has rules: age minimums, a food handler certificate for the kitchen, set days and hours. Someone has to decide who to accept, who to waitlist, and who needs a follow-up. In n8n that is one LLM node behind a webhook. The risk is what comes next: the workflow runs unattended, and when a teenager is waitlisted instead of redirected, nobody can see what the model was told or why it answered the way it did.

## What you'll build

An n8n instance in Docker with a four-node workflow: **Sign-up webhook, Screen sign-up (gpt-4o-mini), Shape the verdict, Respond**. You POST a form (`name`, `age`, `shift`, `availability`, `certificate`, `notes`) and get back `accept`, `waitlist` or `needs-info`, with a one-sentence reason and a next step for the coordinator. The shift rules live in the LLM node's system prompt.

Tracing is not part of the workflow. The Dockerfile installs the `n8n-observability` package and points n8n's `EXTERNAL_HOOK_FILES` at it; the hooks export OpenTelemetry spans to Opik's OTLP endpoint. `setup.sh` does the rest through the n8n API: claims the instance, creates the OpenAI credential from your environment, imports the workflow, activates it.

## See it in Opik

Open the project **n8n-food-bank-volunteers**. After `./demo.sh` it holds 4 traces, each named `Volunteer screening` (the workflow name), one per sign-up. Open one: it has 5 spans, all type `general` — the workflow root, then `Sign-up webhook`, `Screen sign-up (gpt-4o-mini)`, `Shape the verdict` and `Respond`, in execution order.

Click `Screen sign-up (gpt-4o-mini)`. Its input shows the node's configuration as flattened `n8n.node.*` fields: the full system prompt with the shift rules (`n8n.node.parameters.messages.values.0.content`), the user template, the raw webhook payload (`n8n.node.input`) and the model's reply (`n8n.node.output`). For the under-18 kitchen applicant that reply reads `needs-info`, "requires a minimum age of 18 and a Food Handler Certificate". For the near-empty form it is `needs-info` with age, availability and licence missing. So "why was Jade not accepted?" is answered by the trace, including which rules the model had.

These are plain OTel node spans, so you will not see token counts, model name or cost columns; the hooks do not map the OpenAI node to an `llm` span.

## Run it yourself

1. Have Docker, `curl` and `python3` installed, and an Opik you can reach (local install or Opik Cloud).
2. Put your settings in the repo-root `.env` or export them:
   ```
   export OPENAI_API_KEY=sk-...
   export OPIK_URL_OVERRIDE=http://localhost:5173/api/   # default local install
   export OPIK_WORKSPACE=default
   # export OPIK_API_KEY=...   # only for authenticated deployments such as Opik Cloud
   ```
   For Opik Cloud use `OPIK_URL_OVERRIDE=https://www.comet.com/opik/api/` and your workspace name.
3. `./setup.sh` builds the image, starts n8n on `localhost:5678` and imports and activates the workflow (about 1.5 minutes the first time). It recreates the n8n volume each run, so re-running never leaves duplicate credentials or workflows.
4. `./demo.sh` posts four sign-ups (about 10 seconds, a fraction of a cent) and prints each verdict.
5. Open the `n8n-food-bank-volunteers` project in Opik.
6. Clean up with `docker compose down -v`.

## Poke around

- Post your own: `curl -X POST localhost:5678/webhook/volunteer-signup -H 'Content-Type: application/json' -d '{"name":"Ana","age":16,"shift":"Sorting, Thursday","availability":"Thursday mornings","certificate":"No","notes":""}'`, then find it in Opik.
- Break a rule on purpose: a 19-year-old asking for Delivery (minimum 21), or a Kitchen applicant whose certificate "expired last year". Read the reason the model gave.
- Log in at `localhost:5678` (`demo@example.com` / `FoodBank-demo-1`, a throwaway local account), loosen a rule in the LLM node's prompt, send the same sign-up again and compare the two traces.
- Change `projectName` in the headers built by `setup.sh` and re-run to route traces to another Opik project.

## Gotchas we hit

- **The span has no output field, and the verdict seems missing.** The hooks attach the node's data as attributes, which Opik shows on the span's *input*: `n8n.node.input` and `n8n.node.output` sit next to the prompt, while the span's output is null. Look at the input panel of the LLM node span, not its output.
- **Traces never arrive from a container pointed at `localhost`.** Inside Docker, `localhost` is the container. `setup.sh` rewrites `localhost`/`127.0.0.1` in `OPIK_URL_OVERRIDE` to `host.docker.internal`, and `docker-compose.yml` adds `extra_hosts: ["host.docker.internal:host-gateway"]` so it also works on Linux.

## How it's put together

- `Dockerfile`: official n8n image plus `n8n-observability`, with `EXTERNAL_HOOK_FILES` set so the hooks load.
- `docker-compose.yml`: runs the image; the OTLP endpoint and headers (workspace, optional key, project name) come from the environment, nothing is stored in the file.
- `workflow/volunteer-screening.json`: the workflow, including the shift rules; the credential id is a placeholder that `setup.sh` fills in.
- `setup.sh`: headless bootstrap through the n8n REST and public API.
- `demo.sh`: four sample sign-ups (accept, waitlist, two needs-info).

---

*built with Opik · inspired by Opik's examples and documentation*
