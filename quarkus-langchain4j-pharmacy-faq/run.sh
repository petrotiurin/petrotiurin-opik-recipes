#!/usr/bin/env bash
# Builds, starts the app, asks the scripted questions, prints answers, shuts down.
# Usage: ./run.sh          scripted demo, then exit
#        ./run.sh serve    leave the service running on $PORT (default 5420)
set -euo pipefail
cd "$(dirname "$0")"

# Pick up keys from a repo-root .env or a local .env without overriding the shell.
for f in ../.env .env; do
  [[ -f "$f" ]] && while IFS='=' read -r k v; do
    [[ "$k" =~ ^[A-Z_]+$ && -z "${!k:-}" && -n "$v" ]] && export "$k=$v"
  done < <(grep -E '^[A-Z_]+=' "$f")
done
: "${OPENAI_API_KEY:?Set OPENAI_API_KEY (see .env.example)}"
export PORT="${PORT:-5420}"

mvn -q -DskipTests package
java -jar target/quarkus-app/quarkus-run.jar > target/app.log 2>&1 &
APP=$!
trap 'kill $APP 2>/dev/null || true; wait $APP 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  grep -q "Indexed" target/app.log 2>/dev/null && break
  kill -0 $APP 2>/dev/null || { cat target/app.log; exit 1; }
  sleep 1
done
grep -q "Indexed" target/app.log || { cat target/app.log; exit 1; }

if [[ "${1:-}" == "serve" ]]; then
  echo "Serving on http://localhost:$PORT/ask?q=... (Ctrl-C to stop)"; wait $APP
fi

QUESTIONS=(
  "How far apart should I space paracetamol doses, and what is the daily maximum on the pack?"
  "Where should I keep my child's mixed liquid antibiotic, and for how long?"
  "Which medicines or supplements should I ask a pharmacist about before taking ibuprofen?"
  "What should I do if I miss a dose of my once-daily tablet?"
  "Can I take warfarin with cranberry juice?"
)
for q in "${QUESTIONS[@]}"; do
  echo "Q: $q"
  echo "A: $(curl -sS --fail --get --data-urlencode "q=$q" "http://localhost:$PORT/ask")"
  echo
done
# Give the batch span processor time to export before the JVM goes away.
sleep 4
