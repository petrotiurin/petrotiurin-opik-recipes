// Runs four scripted guest requests through the reservation assistant.
import "./env.ts";
import { VoltAgent } from "@voltagent/core";
import { createReservationAgent } from "./agent.ts";
import { observability, PROJECT_NAME } from "./observability.ts";

// Don't inherit a local LLM proxy from the build machine.
delete process.env.OPENAI_BASE_URL;

// VoltAgent sends the system prompt inside messages, which makes the AI SDK print
// a known warning per request; filter just that one line.
const realWarn = console.warn.bind(console);
console.warn = (...args: unknown[]) => {
  if (typeof args[0] === "string" && args[0].includes("System messages in the prompt")) return;
  realWarn(...args);
};

if (!process.env.OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const agent = createReservationAgent();

// Registering the agent on a VoltAgent instance hands it the Opik-wired
// observability; without it no spans are exported. No `server` option: stays a script.
new VoltAgent({ agents: { agent }, observability });

const REQUESTS = [
  // 1. Availability only: one check_availability call.
  "What dinner times does Fennel & Flame have on December 12th for a party of 4?",
  // 2. Chain: check_availability -> book_table.
  "Please book Kiln Street Noodles on 2026-12-13 at 19:30 for 2 people, under the name Priya Raman.",
  // 3. Full slot: the oyster bar is booked out on the 12th after 17:30.
  "Can I get a table for 3 at Saltmarsh Oyster Bar on 2026-12-12 at 19:30? Name is Tom Okafor.",
  // 4. Cancel the booking from request 2 (it gets id SM-4201).
  "Actually, please cancel reservation SM-4201.",
];

for (const [i, request] of REQUESTS.entries()) {
  console.log(`\n=== Request ${i + 1} ===`);
  console.log(`Guest:     ${request}`);
  const result = await agent.generateText(request);
  console.log(`Assistant: ${result.text}`);
}

// Flush the batch span processor, otherwise the last spans die with the process.
await observability.shutdown();
console.log(`\nDone. Open the "${PROJECT_NAME}" project in Opik to see the traces.`);
process.exit(0);
