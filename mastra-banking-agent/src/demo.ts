// Plays three scripted customer requests; each becomes one trace in Opik.
import { config } from "dotenv";
import { fileURLToPath } from "node:url";

// Fall back to the repo-root .env; already-set env vars are never overridden.
config({
  path: [fileURLToPath(new URL("../.env", import.meta.url)), fileURLToPath(new URL("../../.env", import.meta.url))],
  quiet: true,
});

if (!process.env.OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

// Import after env is loaded: the exporter reads its settings at construction.
const { makeMastra, PROJECT } = await import("./mastra.ts");
const { Ledger } = await import("./tools.ts");

const ledger = new Ledger();
const mastra = makeMastra(ledger);
const agent = mastra.getAgent("bankingAgent");

const REQUESTS = [
  // One tool: get_balance.
  "How much money is in my checking account right now?",
  // Two tools with different args: list_transactions, then reasoning over them.
  "Show my last 3 checking transactions. Anything that looks unusual?",
  // Write action: get_balance/list_transactions are optional, freeze_card must fire.
  "I think my card ending 4417 was stolen. Please freeze it, and tell me what the last charge on checking was.",
];

for (const [i, request] of REQUESTS.entries()) {
  console.log(`\n=== Request ${i + 1} ===\nCustomer: ${request}`);
  const result = await agent.generate(request, { maxSteps: 6 });
  console.log(`Agent:    ${result.text}`);
}
console.log("\nCard states:", Object.values(ledger.cards).map((c) => `${c.last4}=${c.frozen ? "frozen" : "active"}`).join(", "));

// shutdown() flushes the OTel exporter; without it the last spans can be lost on exit.
await mastra.shutdown();
console.log(`\nDone. Open the "${PROJECT}" project in Opik to see the traces.`);
