import { describe, expect, it } from "vitest";
import { Ledger, makeTools } from "../src/tools.ts";
import { makeMastra } from "../src/mastra.ts";

// Tools are plain Mastra tools: they run directly, no model and no Opik needed.
const run = (tool: any, input: unknown) => tool.execute(input, {});

describe("banking tools", () => {
  it("returns a balance and an error for unknown accounts", async () => {
    const { getBalance } = makeTools(new Ledger());
    expect(await run(getBalance, { account_id: "ACC-CHK-001" })).toEqual({ account_id: "ACC-CHK-001", balance_eur: 2486.35 });
    expect(await run(getBalance, { account_id: "NOPE" })).toHaveProperty("error");
  });

  it("limits and orders transactions newest first", async () => {
    const { listTransactions } = makeTools(new Ledger());
    const res = await run(listTransactions, { account_id: "ACC-CHK-001", limit: 2 });
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].date >= res.transactions[1].date).toBe(true);
  });

  it("freezes only the requested card", async () => {
    const ledger = new Ledger();
    const { freezeCard } = makeTools(ledger);
    expect(await run(freezeCard, { card_id: "CARD-4417" })).toMatchObject({ status: "frozen", last4: "4417" });
    expect(ledger.cards["CARD-4417"].frozen).toBe(true);
    expect(ledger.cards["CARD-9902"].frozen).toBe(false);
  });
});

describe("tracing switch", () => {
  it("builds the Mastra instance with OPIK_TRACK_DISABLE=true and still runs tools", async () => {
    process.env.OPIK_TRACK_DISABLE = "true";
    const ledger = new Ledger();
    const mastra = makeMastra(ledger);
    expect(mastra.getAgent("bankingAgent")).toBeDefined();
    const { getBalance } = makeTools(ledger);
    expect(await run(getBalance, { account_id: "ACC-SAV-002" })).toMatchObject({ balance_eur: 12010 });
  });
});
