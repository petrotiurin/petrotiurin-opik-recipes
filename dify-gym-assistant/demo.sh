#!/usr/bin/env bash
# Ask the Iron & Bloom assistant five member questions through Dify's service
# API (the same API a studio website widget would call), in one conversation.
# Each turn becomes a trace in the Opik project "dify-gym-assistant".
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE="$HERE/.dify-state.json"

if [ ! -f "$STATE" ]; then
  echo "No .dify-state.json found. Run ./setup.sh first." >&2
  exit 1
fi

python3 - "$STATE" <<'PY'
import json, sys, urllib.request

state = json.load(open(sys.argv[1]))
url, key = state["dify_url"], state["app_api_key"]

QUESTIONS = [
    "What's the difference between the Iron and Iron Plus memberships?",
    "I'm travelling for two months. How do I freeze my membership and what does it cost?",
    "What classes are on Thursday evening?",
    "If I cancel a Spin booking 2 hours before it starts, what happens on the Iron plan?",
    "Can I get a refund for last month if I never came?",
]

conversation_id = ""  # one conversation, so the turns form a thread
for i, q in enumerate(QUESTIONS, 1):
    print(f"\n[{i}/{len(QUESTIONS)}] Member: {q}")
    req = urllib.request.Request(
        f"{url}/v1/chat-messages",
        data=json.dumps({
            "inputs": {}, "query": q, "response_mode": "blocking",
            "conversation_id": conversation_id, "user": "demo-member",
        }).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        body = json.load(resp)
    conversation_id = body.get("conversation_id", conversation_id)
    usage = (body.get("metadata") or {}).get("usage") or {}
    print(f"\nAssistant: {body['answer']}")
    print(f"  (tokens: {usage.get('prompt_tokens')} prompt / {usage.get('completion_tokens')} completion)")

print("\nDone. Open the 'dify-gym-assistant' project in Opik to see one trace per turn.")
PY
