import { config } from "dotenv";
import { createInterface } from "node:readline/promises";
import OpenAI from "openai";
import { Opik } from "opik";
import { EnergyCoach } from "./coach.js";
import { fetchTurnCosts, formatCostTable, type TurnRecord } from "./report.js";

// Load the nearest .env (this folder, then the repo root) without overriding the shell.
config({ path: [".env", "../.env"], override: false, quiet: true });

const openai = new OpenAI();
// Every trace goes to this project. Pinned in code because a shared Opik config may name
// another default project, and traces would silently land there.
const PROJECT = "openai-ts-energy-coach";
const opik = new Opik({ projectName: PROJECT });

// Two scripted conversations so the demo runs with no typing.
const DEMO: Record<string, { household: string; turns: string[] }> = {
  "okafor-laundry-habits": {
    household: "maple-street",
    turns: [
      "Our bills are creeping up. Where is the laundry costing us the most?",
      "How much does it cost us to run the tumble dryer 5 hours a week?",
      "We're on a flat tariff. Would moving to Night Saver help if we ran the dishwasher at night?",
    ],
  },
  "ines-ev-charging": {
    household: "harbour-flat",
    turns: [
      "I charge my EV about 3 times a week. Is it worth charging overnight?",
      "Each charge is roughly 6 hours on my 7 kW charger. What does that cost per month overnight?",
      "And what if I accidentally charged at peak instead?",
    ],
  },
};

async function runDemo(): Promise<void> {
  const turnRecords: TurnRecord[] = [];
  let likedTraceId = "";
  for (const [conversationId, { household, turns }] of Object.entries(DEMO)) {
    console.log(`\n=== Conversation: ${conversationId} ===`);
    const coach = new EnergyCoach(conversationId, household, openai, opik);
    for (const [i, userMessage] of turns.entries()) {
      console.log(`\nYou:    ${userMessage}`);
      const { reply, traceId } = await coach.answer(userMessage);
      console.log(`Coach:  ${reply}`);
      turnRecords.push({ conversationId, turn: i + 1, traceId });
      // The EV owner is happy with the final answer of her conversation.
      if (conversationId === "ines-ev-charging" && i === turns.length - 1) likedTraceId = traceId;
    }
  }

  // Traces must exist server-side before a score can attach to them.
  await opik.flush();
  // Feedback attaches to a trace by id and shows as a "user-satisfaction" column in the
  // trace table and thread list. The call returns void; flush sends it.
  opik.logTracesFeedbackScores([
    { id: likedTraceId, name: "user-satisfaction", value: 1, reason: "Thumbs-up on the overnight charging answer." },
  ]);
  await opik.flush();
  console.log(`\nLogged user-satisfaction=1 on trace ${likedTraceId}`);

  // Opik prices each llm span from its token usage; read the per-turn totals back.
  console.log("\nCost per turn (from Opik):");
  console.log(formatCostTable(await fetchTurnCosts(opik, PROJECT, turnRecords)));
}

async function runInteractive(): Promise<void> {
  const coach = new EnergyCoach(`interactive-${Date.now().toString(36)}`, "maple-street", openai, opik);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  console.log(`Wattson energy coach (${coach.conversationId}). Ctrl+C to quit.`);
  for (;;) {
    const line = (await rl.question("\nYou: ")).trim();
    if (line) console.log(`Coach: ${(await coach.answer(line)).reply}`);
  }
}

try {
  if (process.argv.includes("--interactive")) await runInteractive();
  else await runDemo();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  // Traces are sent in the background; a short script exits before they are delivered
  // unless you flush, and the project stays empty.
  await opik.flush();
}
