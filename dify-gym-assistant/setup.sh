#!/usr/bin/env bash
# Bring up Dify (pinned to release 1.17.1) and configure it headlessly.
# Idempotent: safe to re-run; each step checks before it creates.
#
# Requires: Docker running and OPENAI_API_KEY exported (or in a .env file).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOCKER_DIR="$HERE/dify-docker"

# Load keys from the repo-root .env, then a local .env, without overriding exported vars.
for envfile in "$HERE/../.env" "$HERE/.env"; do
  if [ -f "$envfile" ]; then
    while IFS= read -r line; do
      case "$line" in ''|\#*) continue ;; esac
      name="${line%%=*}"
      [ -z "${!name+x}" ] && export "$line"
    done < "$envfile"
  fi
done

DIFY_PORT="${DIFY_PORT:-5430}"
PROJECT="${COMPOSE_PROJECT:-ironbloom-dify}"

# 1. Create dify-docker/.env from the vendored upstream template on first run.
#    Appended: project name, nginx port, and a slimmer profile list (no vector
#    store, no websocket service) since this app uses no knowledge base.
if [ ! -f "$DOCKER_DIR/.env" ]; then
  cp "$DOCKER_DIR/env.example" "$DOCKER_DIR/.env"
  {
    echo ""
    echo "# --- dify-gym-assistant overrides ---"
    echo "COMPOSE_PROJECT_NAME=$PROJECT"
    echo "EXPOSE_NGINX_PORT=$DIFY_PORT"
    echo "COMPOSE_PROFILES=postgresql"
  } >> "$DOCKER_DIR/.env"
  echo "Created dify-docker/.env (port $DIFY_PORT)"
fi

# 2. Start the stack (first run pulls ~10 images).
echo "Starting the Dify stack..."
docker compose -p "$PROJECT" -f "$DOCKER_DIR/docker-compose.yaml" -f "$DOCKER_DIR/docker-compose.opik.yaml" \
  --project-directory "$DOCKER_DIR" up -d

# 3. Configure everything through the console API.
DIFY_URL="http://localhost:$DIFY_PORT" python3 "$HERE/configure_dify.py"

echo ""
echo "Dify UI:  http://localhost:$DIFY_PORT  (login: admin@ironbloom.example / IronBloomDemo2026)"
echo "Teardown: docker compose -p $PROJECT -f dify-docker/docker-compose.yaml -f dify-docker/docker-compose.opik.yaml --project-directory dify-docker down -v"
