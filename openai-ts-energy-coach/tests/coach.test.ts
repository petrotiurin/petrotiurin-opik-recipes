import { describe, expect, it } from "vitest";
import { Opik } from "opik";
import { buildSystemPrompt, EnergyCoach, runTool, type ChatClient } from "../src/coach.js";
import { appliances, estimateRunningCost, plans } from "../src/data.js";
import { formatCostTable } from "../src/report.js";

// Scripted model: first answer asks for the cost tool, second answer is plain text.
function stubClient(): ChatClient {
  let call = 0;
  const create = async () => {
    call++;
    const message =
      call === 1
        ? {
            role: "assistant",
            content: null,
            tool_calls: [
              {
                id: "c1",
                type: "function",
                function: {
                  name: "estimate_running_cost",
                  arguments: JSON.stringify({ appliance_id: "tumble-dryer", hours_per_week: 5, window: "peak" }),
                },
              },
            ],
          }
        : { role: "assistant", content: "Dryer costs about EUR 12.57 a month." };
    return { choices: [{ message }] };
  };
  return { chat: { completions: { create } } } as unknown as ChatClient;
}

describe("cost tool", () => {
  it("prices an appliance on the plan's rate", () => {
    const r = estimateRunningCost(plans["volt-flat"]!, "tumble-dryer", 5, "peak");
    expect(r).toMatchObject({ kwh_per_week: 10, eur_per_week: 2.9, eur_per_month: 12.57 });
  });

  it("offpeak is cheaper than peak on Night Saver", () => {
    const plan = plans["volt-night"]!;
    const peak = estimateRunningCost(plan, "ev-charger", 6, "peak");
    const off = estimateRunningCost(plan, "ev-charger", 6, "offpeak");
    expect((off as { eur_per_week: number }).eur_per_week).toBeLessThan((peak as { eur_per_week: number }).eur_per_week);
  });

  it("rejects unknown appliances and bad arguments", () => {
    expect(estimateRunningCost(plans["volt-flat"]!, "toaster", 1, "peak")).toHaveProperty("error");
    expect(runTool("maple-street", "estimate_running_cost", "not json")).toHaveProperty("error");
  });
});

describe("prompt", () => {
  it("embeds the household's tariff and only its own appliances", () => {
    const prompt = buildSystemPrompt("harbour-flat");
    expect(prompt).toContain("Volt Night Saver");
    expect(prompt).toContain("ev-charger");
    expect(prompt).not.toContain("tumble-dryer");
    expect(Object.keys(appliances)).toContain("ev-charger");
  });
});

describe("coach with tracking disabled", () => {
  it("runs the tool loop through the traced path and keeps history", async () => {
    // trackDisable makes the Opik client and trackOpenAI no-ops, so the coach runs offline.
    const opik = new Opik({ projectName: "unit-tests", apiUrl: "http://localhost:1/api", trackDisable: true } as never);
    const coach = new EnergyCoach("t1", "maple-street", stubClient(), opik);
    const turn = await coach.answer("What does the dryer cost?");
    expect(turn.reply).toContain("12.57");
    expect(turn.traceId).toBeTruthy();
    // system + user + assistant(tool call) + tool result + assistant reply
    expect(coach.messages).toHaveLength(5);
    expect(coach.messages[3]).toMatchObject({ role: "tool" });
  });
});

describe("cost table", () => {
  it("prints per-turn and per-conversation totals, n/a when missing", () => {
    const out = formatCostTable([
      { conversationId: "a", turn: 1, traceId: "x", costUsd: 0.0001 },
      { conversationId: "a", turn: 2, traceId: "y", costUsd: undefined },
    ]);
    expect(out).toContain("$0.000100");
    expect(out).toContain("n/a");
    expect(out.split("\n").at(-1)).toContain("all");
  });
});
