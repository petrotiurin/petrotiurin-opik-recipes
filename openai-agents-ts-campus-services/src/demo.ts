import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { run, setTraceProcessors, withTrace } from "@openai/agents";
import { Opik } from "opik";
import { OpikAgentsProcessor } from "./opikProcessor.js";
import type { AgentInputItem } from "@openai/agents";
import { triageAgent } from "./agents.js";

// Load the nearest .env (this folder, then the repo root) without overriding the shell.
const here = dirname(fileURLToPath(import.meta.url));
for (const p of [resolve(here, "../.env"), resolve(here, "../../.env")]) config({ path: p, override: false });

// Opik settings (URL, workspace, API key) come from the environment; the project is set here.
// setTraceProcessors replaces the SDK's default exporter, so traces go to Opik instead of OpenAI.
const opik = new Opik({ projectName: "openai-agents-ts-campus-services" });
const processor = new OpikAgentsProcessor(opik);
setTraceProcessors([processor]);

interface Turn {
  user: string;
  expectedAgent: string;
}

// Scripted conversations; the last one crosses desks on purpose.
export const CONVERSATIONS: Record<string, Turn[]> = {
  "housing-swap": [
    { user: "Hi, I'm Dana Whitfield (S1042). Any single rooms open under $900 a month?", expectedAgent: "Housing Agent" },
    { user: "Please put in a room change request for BIRCH-214.", expectedAgent: "Housing Agent" },
  ],
  "aid-balance": [
    { user: "I'm Dana Whitfield, S1042. What is the status of my aid and what do I owe?", expectedAgent: "Financial Aid Agent" },
    { user: "Set me up on a 4 month payment plan please.", expectedAgent: "Financial Aid Agent" },
  ],
  "transcript-hold": [
    { user: "S1042 here. Order an official transcript sent to Northgate Graduate School.", expectedAgent: "Registrar Agent" },
    { user: "What is that hold about, and can I pay it off in installments?", expectedAgent: "Financial Aid Agent" },
  ],
};

async function main() {
  for (const [name, turns] of Object.entries(CONVERSATIONS)) {
    const threadId = `${name}-${Math.random().toString(36).slice(2, 8)}`;
    console.log(`\n=== ${name} (thread ${threadId}) ===`);
    let history: AgentInputItem[] = [];
    for (const turn of turns) {
      console.log(`\nStudent: ${turn.user}`);
      // groupId is the thread id: both turns of a conversation land in one Opik thread.
      const { result, traceId } = await withTrace(
        "Campus services turn",
        async (t) => ({
          result: await run(triageAgent, [...history, { role: "user", content: turn.user }]),
          traceId: t.traceId,
        }),
        { groupId: threadId },
      );
      const actual = result.lastAgent?.name ?? "?";
      // Feedback score on the turn's trace: did the right desk end up answering?
      processor.score(traceId, {
        name: "routed_to_expected_desk",
        value: actual === turn.expectedAgent ? 1 : 0,
        reason: `expected ${turn.expectedAgent}, got ${actual}`,
      });
      console.log(`${actual}: ${result.finalOutput}`);
      history = result.history;
    }
  }
}

main()
  // Flush before exit: the Opik client batches in the background and the script would drop the tail.
  .finally(() => opik.flush())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
