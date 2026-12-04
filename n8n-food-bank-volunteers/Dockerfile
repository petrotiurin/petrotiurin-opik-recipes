# n8n with zero-code Opik tracing: n8n-observability registers OpenTelemetry
# lifecycle hooks via EXTERNAL_HOOK_FILES, so no node or workflow code is needed.
FROM n8nio/n8n:2.41.7

USER root
RUN npm install -g n8n-observability@1.0.3

# Without this env var n8n never loads the hooks and nothing reaches Opik.
ENV EXTERNAL_HOOK_FILES=/usr/local/lib/node_modules/n8n-observability/dist/hooks.cjs

USER node
