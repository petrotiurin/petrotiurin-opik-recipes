// Agent factory: one fresh ReAct agent (and fresh memory) per request, so each
// request becomes its own trace in Opik.
import { ReActAgent } from "beeai-framework/agents/react/agent";
import { OpenAIChatModel } from "beeai-framework/adapters/openai/backend/chat";
import { UnconstrainedMemory } from "beeai-framework/memory/unconstrainedMemory";
import { createTools } from "./tools.js";
import type { LabStore } from "./store.js";

export const INSTRUCTIONS = `You are the booking assistant for the Halvorsen Teaching Lab. Equipment ids: confocal, centrifuge, printer3d.

For each request:
1. Check the requester's training for the equipment with check_training. Never book for someone who is not trained; explain which training they need instead.
2. Check the requested date with check_availability. If the wanted time is taken, offer the closest free window instead of booking it.
3. Only when training and availability are both fine, call book_equipment with exactly the date, start hour and number of hours the requester asked for (a range like 10:00 to 12:00 is start_hour 10, hours 2).

Finish with one short message to the requester saying what was booked, or why nothing was and what they can do next.`;

export type RunOptions = { maxIterations?: number };

export function createBookingAgent(store: LabStore, modelId = process.env.BOOKING_MODEL ?? "gpt-4o-mini"): ReActAgent {
  return new ReActAgent({
    llm: new OpenAIChatModel(modelId),
    tools: createTools(store),
    memory: new UnconstrainedMemory(),
  });
}

/** One request in, the agent's final answer out. */
export async function handleRequest(store: LabStore, request: string, opts: RunOptions = {}): Promise<string> {
  const agent = createBookingAgent(store);
  // agent.run takes { prompt } plus an options object; maxIterations caps the ReAct loop.
  const response = await agent.run(
    { prompt: `${INSTRUCTIONS}\n\nRequest: "${request}"` },
    { execution: { maxIterations: opts.maxIterations ?? 8, maxRetriesPerStep: 3, totalMaxRetries: 10 } },
  );
  return response.result.text;
}
