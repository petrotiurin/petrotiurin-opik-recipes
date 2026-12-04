import type OpenAI from "openai";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import { appliances, estimateRunningCost, households, plans, type Window } from "./data.js";

export const MODEL = "gpt-4o-mini";
const MAX_TOOL_ROUNDS = 3;

export function buildSystemPrompt(householdId: string): string {
  const household = households[householdId];
  if (!household) throw new Error(`Unknown household '${householdId}'`);
  const plan = plans[household.plan]!;
  const owned = household.appliances
    .map((id) => `- ${id}: ${appliances[id]?.label}, ${appliances[id]?.kwh_per_hour} kWh/hour`)
    .join("\n");
  return `You are Wattson, a friendly home-energy-saving coach. Give short, concrete advice.
Never do arithmetic on prices yourself: call estimate_running_cost for every cost figure.

Household: ${household.name} (${household.occupants} people). ${household.home}.
Typical use: ${household.monthly_kwh} kWh per month. ${household.notes}

Tariff: ${plan.name}. ${plan.description}
Peak rate EUR ${plan.rates_eur_per_kwh.peak}/kWh, off-peak rate EUR ${plan.rates_eur_per_kwh.offpeak}/kWh${
    plan.offpeak_window ? ` (off-peak window ${plan.offpeak_window})` : ""
  }, standing charge EUR ${plan.standing_charge_eur_per_day}/day.

Appliances in this home:
${owned}
`;
}

const tools: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "estimate_running_cost",
      description: "Cost of running one of the household's appliances on its current tariff.",
      parameters: {
        type: "object",
        properties: {
          appliance_id: { type: "string", enum: Object.keys(appliances) },
          hours_per_week: { type: "number" },
          window: { type: "string", enum: ["peak", "offpeak"], description: "Which tariff rate applies." },
        },
        required: ["appliance_id", "hours_per_week", "window"],
      },
    },
  },
];

export function runTool(householdId: string, name: string, rawArgs: string): unknown {
  if (name !== "estimate_running_cost") return { error: `Unknown tool ${name}` };
  let args: { appliance_id?: string; hours_per_week?: number; window?: Window };
  try {
    args = JSON.parse(rawArgs);
  } catch {
    return { error: "Arguments were not valid JSON" };
  }
  const plan = plans[households[householdId]!.plan]!;
  return estimateRunningCost(plan, args.appliance_id ?? "", args.hours_per_week ?? NaN, args.window ?? "peak");
}

/** Minimal slice of the OpenAI client the coach needs, so tests can stub it. */
export type ChatClient = Pick<OpenAI, "chat">;

export interface TurnResult {
  reply: string;
}

/** One instance per conversation; keeps the message history. */
export class EnergyCoach {
  readonly messages: ChatCompletionMessageParam[];

  constructor(
    readonly conversationId: string,
    readonly householdId: string,
    private readonly openai: ChatClient,
  ) {
    this.messages = [{ role: "system", content: buildSystemPrompt(householdId) }];
  }

  async answer(userMessage: string): Promise<TurnResult> {
    this.messages.push({ role: "user", content: userMessage });
    let reply = "";
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const response = await this.openai.chat.completions.create({
        model: MODEL,
        messages: this.messages,
        tools,
        temperature: 0.2,
      });
      const message = response.choices[0]!.message;
      this.messages.push(message);
      if (!message.tool_calls?.length) {
        reply = message.content ?? "";
        break;
      }
      for (const call of message.tool_calls) {
        if (call.type !== "function") continue;
        const result = runTool(this.householdId, call.function.name, call.function.arguments);
        this.messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    return { reply };
  }
}
