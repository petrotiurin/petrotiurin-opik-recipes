import { Agent } from "@mastra/core/agent";
import { openai } from "@ai-sdk/openai";
import type { Ledger } from "./tools.ts";
import { makeTools } from "./tools.ts";

export function makeBankingAgent(ledger: Ledger) {
  return new Agent({
    id: "banking-agent",
    name: "harbor-bank-assistant",
    instructions:
      "You are the personal-banking assistant for Harbor & Pine Bank (fictional). " +
      "Customer accounts: ACC-CHK-001 (checking), ACC-SAV-002 (savings); cards: CARD-4417, CARD-9902. " +
      "Never state a balance or transaction from memory: call get_balance or list_transactions first. " +
      "Only call freeze_card when the customer clearly asks to freeze or block a card, " +
      "or reports it lost or stolen. Be brief: 2-3 sentences, amounts in EUR.",
    model: openai("gpt-4o-mini"),
    tools: makeTools(ledger),
  });
}
