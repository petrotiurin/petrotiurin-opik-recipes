import { defineConfig } from "vitest/config";

// Tests run offline: Opik tracking is switched off so track() and trackOpenAI() record nothing.
export default defineConfig({
  test: { env: { OPIK_TRACK_DISABLE: "true" } },
});
