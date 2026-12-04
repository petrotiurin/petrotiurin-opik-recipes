// Usage: npm run demo -- [--scenario simple|conflict|untrained|all]   (default: all)
import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// Own .env first, then the repo-root one; variables already in the shell win.
config({
  path: [fileURLToPath(new URL("../.env", import.meta.url)), fileURLToPath(new URL("../../.env", import.meta.url))],
  quiet: true,
});
delete process.env.OPENAI_BASE_URL; // use the public OpenAI API even if a dev proxy is configured

const { values } = parseArgs({ options: { scenario: { type: "string", default: "all" } } });

const { SCENARIOS, findScenario, newStore } = await import("./scenarios.js");
const picked = values.scenario === "all" ? SCENARIOS : [findScenario(values.scenario!)].filter((s) => s !== undefined);
if (picked.length === 0) {
  console.error(`Unknown scenario "${values.scenario}". Choose: ${SCENARIOS.map((s) => s.name).join(", ")}, all`);
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

// Start tracing before BeeAI is imported so every run below is instrumented.
const { setupTracing, PROJECT_NAME } = await import("./tracing.js");
const tracing = setupTracing(process.env.BOOKING_MODEL ?? "gpt-4o-mini");
const { handleRequest } = await import("./agent.js");

let failures = 0;
for (const s of picked) {
  console.log(`\n=== ${s.name}: ${s.summary} ===\nRequest: ${s.request}`);
  const store = newStore(s);
  const answer = await handleRequest(store, s.request);
  console.log(`Agent: ${answer}`);
  console.log(`Bookings now: ${JSON.stringify(store.bookings)}`);
  if (!s.expect.test(answer)) {
    failures++;
    console.log(`(!) answer differs from the usual outcome, matched against ${s.expect}`);
  }
}

await tracing.shutdown(); // flush spans to Opik before the process exits
console.log(`\nDone. Open the "${PROJECT_NAME}" project in Opik to see the traces.`);
process.exit(0); // model output varies between runs, so a mismatch is reported above but is not a failure
