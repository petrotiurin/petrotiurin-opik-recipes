import { defineConfig } from "vitest/config";

export default defineConfig({
  // OPIK_TRACK_DISABLE makes the Opik client drop all traces and spans, so tests send nothing.
  test: { env: { OPIK_TRACK_DISABLE: "true", OPIK_URL_OVERRIDE: "http://localhost:1/api/" } },
});
