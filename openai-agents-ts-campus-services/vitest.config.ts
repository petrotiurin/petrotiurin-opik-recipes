import { defineConfig } from "vitest/config";

// Tests are offline: tracing is switched off for the Agents SDK and no real Opik client is built.
export default defineConfig({
  test: { env: { OPENAI_AGENTS_DISABLE_TRACING: "true" } },
});
