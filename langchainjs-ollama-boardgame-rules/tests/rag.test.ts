import { afterEach, describe, expect, it, vi } from "vitest";
import { Document } from "@langchain/core/documents";
import { FakeListChatModel, FakeEmbeddings } from "@langchain/core/utils/testing";
import { RunnableLambda } from "@langchain/core/runnables";
import { buildChain, formatContext, sourceLabel, storeRetriever } from "../src/chain.js";
import { loadRulebooks, splitRulebooks } from "../src/loader.js";
import { declined, demoQuestions, diagnose } from "../src/questions.js";
import { buildStore } from "../src/store.js";
import { Tracing } from "../src/tracing.js";

afterEach(() => vi.unstubAllEnvs());

describe("loading and splitting", () => {
  it("loads the three rulebooks with their game titles", () => {
    expect(loadRulebooks().map((d) => d.metadata.game)).toEqual(["Lantern Heist", "Moss & Mushroom", "Tidewater Merchants"]);
  });

  it("prefixes every chunk with its game and keeps chunks small", async () => {
    const chunks = await splitRulebooks(loadRulebooks());
    expect(chunks.length).toBeGreaterThan(9);
    for (const c of chunks) {
      expect(c.pageContent.startsWith(`[${c.metadata.game}]`)).toBe(true);
      expect(c.pageContent.length).toBeLessThan(700);
    }
  });
});

describe("retrieval and prompt", () => {
  it("builds a store and returns top-k chunks", async () => {
    const store = await buildStore(await splitRulebooks(loadRulebooks()), new FakeEmbeddings());
    expect(await storeRetriever(store, 2).invoke("anything")).toHaveLength(2);
  });

  it("labels chunks by game and section, and numbers the context", () => {
    const d = new Document({ pageContent: "[Lantern Heist] ## Edge cases\nText", metadata: { game: "Lantern Heist" } });
    expect(sourceLabel(d)).toBe("Lantern Heist / Edge cases");
    expect(formatContext([d, d])).toMatch(/^\(1\) .*\n\n\(2\) /s);
  });
});

describe("diagnosis", () => {
  const [turnOrder] = demoQuestions;
  it("separates retrieval misses from generation misses", () => {
    expect(diagnose(turnOrder!.expected, ["Moss & Mushroom / Winning"], "Two.")).toMatch(/^retrieval miss/);
    expect(diagnose(turnOrder!.expected, [turnOrder!.expected!], "The rulebooks don't cover that.")).toMatch(/^generation miss/);
    expect(diagnose(turnOrder!.expected, [turnOrder!.expected!], "Two actions.")).toMatch(/^ok/);
    expect(diagnose(null, [], "Six.")).toMatch(/^bad/);
    expect(declined("The rulebooks don't cover that.")).toBe(true);
  });
});

describe("chain with tracking disabled", () => {
  it("answers through a traced invoke without Opik or Ollama", async () => {
    vi.stubEnv("OPIK_TRACK_DISABLE", "true");
    const tracing = new Tracing();
    expect(tracing.handler).toBeNull(); // nothing is installed, so no trace can be logged

    const doc = new Document({ pageContent: "[Lantern Heist] ## Turn order\nTwo actions.", metadata: { game: "Lantern Heist" } });
    const chain = buildChain(RunnableLambda.from(async () => [doc]), new FakeListChatModel({ responses: ["Two."] }));
    const out = await chain.invoke("How many actions?", { callbacks: tracing.callbacks });
    expect(out).toEqual({ answer: "Two.", sources: ["Lantern Heist / Turn order"] });
    await tracing.flush();
  });
});
