#!/usr/bin/env bash
# Fully headless setup: build + start n8n (Opik OTel hooks baked in), claim the
# instance, create the OpenAI credential from $OPENAI_API_KEY, import + activate
# the workflow through the n8n API. Needs docker, curl, python3.
set -euo pipefail
cd "$(dirname "$0")"

N8N_URL="http://localhost:5678"
# Local-only throwaway owner account for the demo instance (n8n requires one).
OWNER_EMAIL="demo@example.com"
OWNER_PASSWORD="FoodBank-demo-1"
PROJECT="n8n-food-bank-volunteers"

# --- 0. Settings: shell env wins over the repo-root .env ---------------------
# Source the repo-root .env, then restore any OPIK_* values already exported.
_url="${OPIK_URL_OVERRIDE:-}"; _ws="${OPIK_WORKSPACE:-}"; _key="${OPIK_API_KEY:-}"
if [ -f ../.env ]; then set -a; . ../.env; set +a; fi
[ -n "$_url" ] && OPIK_URL_OVERRIDE="$_url"
[ -n "$_ws" ] && OPIK_WORKSPACE="$_ws"
[ -n "$_key" ] && OPIK_API_KEY="$_key"
: "${OPENAI_API_KEY:?Set OPENAI_API_KEY (shell env or repo-root .env)}"
OPIK_URL="${OPIK_URL_OVERRIDE:-http://localhost:5173/api/}"
OPIK_URL="${OPIK_URL%/}/"
OPIK_WORKSPACE="${OPIK_WORKSPACE:-default}"

# The exporter runs inside Docker: "localhost" must become the host machine.
CONTAINER_URL="$(echo "$OPIK_URL" | sed -E 's#//(localhost|127\.0\.0\.1)#//host.docker.internal#')"
# n8n-observability exports OTLP/HTTP; Opik's OTLP endpoint takes the workspace,
# an optional API key, and projectName, which routes every trace to one project.
export OTEL_EXPORTER_OTLP_ENDPOINT="${CONTAINER_URL}v1/private/otel"
HEADERS="Comet-Workspace=${OPIK_WORKSPACE},projectName=${PROJECT}"
[ -n "${OPIK_API_KEY:-}" ] && HEADERS="Authorization=${OPIK_API_KEY},${HEADERS}"
export OTEL_EXPORTER_OTLP_HEADERS="$HEADERS"

json() { python3 -c "import json,sys; d=json.load(sys.stdin); print(d$1)"; }

# --- 1. Start n8n from a clean volume (keeps re-runs free of duplicate
#        credentials and workflows) -------------------------------------------
echo "==> Building and starting n8n (bakes n8n-observability into the image)"
docker compose down -v >/dev/null 2>&1 || true
docker compose up -d --build

echo -n "==> Waiting for n8n"
for _ in $(seq 1 90); do
  curl -sf "$N8N_URL/healthz/readiness" >/dev/null 2>&1 && { echo " - up"; break; }
  echo -n "."; sleep 2
done
curl -sf "$N8N_URL/healthz/readiness" >/dev/null || { echo "n8n did not come up"; exit 1; }

# --- 2. Owner account + API key via REST (no browser) -------------------------
# The session cookie is bound to a browser-id header, so every call sends one.
COOKIES="$(mktemp)"; trap 'rm -f "$COOKIES"' EXIT
BID="setup-script"
SETUP_BODY=$(printf '{"email":"%s","firstName":"Demo","lastName":"Owner","password":"%s"}' "$OWNER_EMAIL" "$OWNER_PASSWORD")
LOGIN_BODY=$(printf '{"emailOrLdapLoginId":"%s","password":"%s"}' "$OWNER_EMAIL" "$OWNER_PASSWORD")
AUTHED=""
echo "==> Claiming the instance"
for _ in $(seq 1 15); do
  if curl -sf -c "$COOKIES" -H 'Content-Type: application/json' -H "browser-id: $BID" \
       -X POST "$N8N_URL/rest/owner/setup" -d "$SETUP_BODY" >/dev/null 2>&1; then AUTHED=yes; break; fi
  if curl -sf -c "$COOKIES" -H 'Content-Type: application/json' -H "browser-id: $BID" \
       -X POST "$N8N_URL/rest/login" -d "$LOGIN_BODY" >/dev/null 2>&1; then AUTHED=yes; break; fi
  sleep 2
done
[ -n "$AUTHED" ] || { echo "could not authenticate against n8n"; exit 1; }

echo "==> Minting an n8n API key"
API_KEY=$(curl -sf -b "$COOKIES" -H 'Content-Type: application/json' -H "browser-id: $BID" \
  -X POST "$N8N_URL/rest/api-keys" \
  -d '{"label":"setup-script","expiresAt":null,"scopes":["workflow:create","workflow:read","workflow:update","workflow:delete","workflow:list","workflow:activate","workflow:deactivate","credential:create","credential:delete","execution:read","execution:list"]}' \
  | json "['data']['rawApiKey']")

api() { # method path [json-body]
  if [ -n "${3:-}" ]; then
    curl -sf -X "$1" "$N8N_URL/api/v1$2" -H "X-N8N-API-KEY: $API_KEY" -H 'Content-Type: application/json' -d "$3"
  else
    curl -sf -X "$1" "$N8N_URL/api/v1$2" -H "X-N8N-API-KEY: $API_KEY"
  fi
}

# --- 3. OpenAI credential, injected from env at runtime -----------------------
echo "==> Creating the OpenAI credential"
CRED_ID=$(api POST /credentials "$(printf '{"name":"OpenAI (food bank volunteers)","type":"openAiApi","data":{"apiKey":"%s"}}' "$OPENAI_API_KEY")" | json "['id']")

# --- 4. Import + activate -----------------------------------------------------
echo "==> Importing workflow/volunteer-screening.json"
WF_BODY=$(python3 - "$CRED_ID" <<'PY'
import json, sys
print(json.dumps(json.load(open("workflow/volunteer-screening.json"))).replace("__OPENAI_CREDENTIAL_ID__", sys.argv[1]))
PY
)
WF_ID=$(api POST /workflows "$WF_BODY" | json "['id']")
echo "==> Activating the workflow"
api POST "/workflows/$WF_ID/activate" "" >/dev/null

echo
echo "Done. n8n UI: $N8N_URL (login: $OWNER_EMAIL / $OWNER_PASSWORD)"
echo "Webhook:      $N8N_URL/webhook/volunteer-signup"
echo "Next:         ./demo.sh"
