#!/usr/bin/env bash
# Post four sign-ups to the webhook. Each request is one workflow execution,
# which the hooks turn into one trace in the Opik project.
set -euo pipefail
WEBHOOK="${WEBHOOK:-http://localhost:5678/webhook/volunteer-signup}"

send() { # json label
  echo "-- $2"
  # Retry ~30s: right after setup.sh the webhook can take a moment to register.
  for _ in $(seq 1 15); do
    if OUT=$(curl -sf -X POST "$WEBHOOK" -H 'Content-Type: application/json' -d "$1"); then
      echo "$OUT" | python3 -m json.tool; echo; return 0
    fi
    sleep 2
  done
  echo "webhook did not answer at $WEBHOOK - did setup.sh finish?" >&2; exit 1
}

send '{"name":"Priya Raman","age":27,"shift":"Kitchen, Saturday morning","availability":"Saturdays all day","certificate":"Yes, Food Handler Certificate valid until 2027","notes":"Cooked in a restaurant for five years."}' \
  "Priya Raman (kitchen, certified, available)"
send '{"name":"Tomas Eklund","age":34,"shift":"Sorting, Tuesday","availability":"Mondays and Wednesdays only","certificate":"No","notes":"Works a night job, can only do weekday afternoons."}' \
  "Tomas Eklund (sorting, availability does not overlap)"
send '{"name":"Jade Okafor","age":17,"shift":"Kitchen, Saturday","availability":"Saturdays","certificate":"No","notes":"Keen to learn to cook for a community project."}' \
  "Jade Okafor (kitchen, under 18, no certificate)"
send '{"name":"Sam Whitlock","age":"","shift":"Delivery","availability":"","certificate":"","notes":"Hi, I would like to help out sometime!"}' \
  "Sam Whitlock (nearly empty form)"

echo "Open the n8n-food-bank-volunteers project in Opik to see the four traces."
