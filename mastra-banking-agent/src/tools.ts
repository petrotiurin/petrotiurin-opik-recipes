// The assistant's three tools, backed by an in-memory fictional ledger so only
// the LLM call leaves your machine.
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export interface Transaction { date: string; merchant: string; amount_eur: number }
export interface Card { card_id: string; last4: string; frozen: boolean }

// Small object instead of module globals; tests build a fresh one per case.
export class Ledger {
  balances: Record<string, number> = { "ACC-CHK-001": 2486.35, "ACC-SAV-002": 12010.0 };
  cards: Record<string, Card> = {
    "CARD-4417": { card_id: "CARD-4417", last4: "4417", frozen: false },
    "CARD-9902": { card_id: "CARD-9902", last4: "9902", frozen: false },
  };
  transactions: Record<string, Transaction[]> = {
    "ACC-CHK-001": [
      { date: "2026-11-30", merchant: "Fjord Grocers", amount_eur: -42.8 },
      { date: "2026-11-29", merchant: "Northwind Transit", amount_eur: -18.5 },
      { date: "2026-11-28", merchant: "Salary - Tidewater Ltd", amount_eur: 3100.0 },
      { date: "2026-11-27", merchant: "Lumen Streaming", amount_eur: -12.99 },
      { date: "2026-11-26", merchant: "QuickPay Online Mart", amount_eur: -389.0 },
    ],
    "ACC-SAV-002": [{ date: "2026-11-15", merchant: "Interest credit", amount_eur: 8.4 }],
  };
}

export function makeTools(ledger: Ledger) {
  const getBalance = createTool({
    id: "get_balance",
    description: "Get the current balance of an account.",
    inputSchema: z.object({ account_id: z.string().describe("e.g. ACC-CHK-001") }),
    execute: async ({ account_id }) => {
      const balance = ledger.balances[account_id];
      if (balance === undefined) return { error: `unknown account ${account_id}` };
      return { account_id, balance_eur: balance };
    },
  });

  const listTransactions = createTool({
    id: "list_transactions",
    description: "List the most recent transactions of an account, newest first.",
    inputSchema: z.object({
      account_id: z.string(),
      limit: z.number().int().min(1).max(10).default(5),
    }),
    execute: async ({ account_id, limit }) => {
      const txs = ledger.transactions[account_id];
      if (!txs) return { error: `unknown account ${account_id}` };
      return { account_id, transactions: txs.slice(0, limit) };
    },
  });

  const freezeCard = createTool({
    id: "freeze_card",
    description: "Freeze a debit card so it declines new payments. Reversible by the customer.",
    inputSchema: z.object({ card_id: z.string().describe("e.g. CARD-4417") }),
    execute: async ({ card_id }) => {
      const card = ledger.cards[card_id];
      if (!card) return { error: `unknown card ${card_id}` };
      card.frozen = true;
      return { card_id, last4: card.last4, status: "frozen" };
    },
  });

  return { getBalance, listTransactions, freezeCard };
}
