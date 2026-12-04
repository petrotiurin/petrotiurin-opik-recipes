import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { recapMatch } from "../src/pipeline.js";
import { buildDraftMessages, checkRecap, countWords, parseTone } from "../src/stages.js";
import { callTracedLlm, createOpik, startTrace } from "../src/tracing.js";
import type { LlmClient, Match } from "../src/types.js";

const matches = JSON.parse(readFileSync("data/matches.json", "utf8")) as Match[];
const [rovers, , greens] = matches;

// Stub model: no network, no keys. Replies with a fixed recap, or tone JSON for the tone stage.
const stub: LlmClient = {
  async complete(model) {
    const text = model.startsWith("gpt-4.1")
      ? '```json\n{"tone":"ok","score":0.8,"reason":"warm"}\n```'
      : "Quarry Rovers beat Fernhill United 3-1 at Quarry Field.";
    return { text, model: `${model}-stub`, usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 } };
  },
};

describe("guardrail checks", () => {
  it("passes a recap with both names and the score inside budget", () => {
    const result = checkRecap(rovers, "Quarry Rovers beat Fernhill United 3-1.");
    expect(result.passed).toBe(true);
  });

  it("reports length, markdown, name and score violations", () => {
    const long = `**Big win** ${"word ".repeat(30)}`;
    const result = checkRecap(greens, long);
    expect(result.passed).toBe(false);
    expect(result.violations.join("|")).toMatch(/too long.*markdown.*Chapel Green FC.*final score 2-5/);
    expect(result.wordCount).toBe(countWords(long));
  });
});

describe("prompt and parsing", () => {
  it("renders the box score and the word budget", () => {
    const user = buildDraftMessages(rovers)[1].content;
    expect(user).toContain("Quarry Rovers 3 - 1 Fernhill United");
    expect(user).toContain("12' goal - Tomas Brandt");
  });

  it("parses tone JSON, tolerating code fences and clamping the score", () => {
    expect(parseTone('```json\n{"tone":"too_harsh","score":1.7,"reason":"r"}\n```')).toEqual({
      tone: "too_harsh",
      score: 1,
      reason: "r",
    });
  });
});

describe("traced functions with tracking disabled", () => {
  it("a hand-built trace and span are harmless no-ops", async () => {
    const opik = createOpik();
    const trace = startTrace(opik, rovers);
    const result = await callTracedLlm(trace, "draft-recap", stub, "gpt-4o-mini", []);
    trace.end();
    await opik.flush();
    expect(result.usage.totalTokens).toBe(15);
  });

  it("callTracedLlm still returns the model result without a parent trace", async () => {
    const result = await callTracedLlm(undefined, "draft-recap", stub, "gpt-4o-mini", []);
    expect(result.usage.totalTokens).toBe(15);
  });

  it("recapMatch runs the whole pipeline against the stub", async () => {
    const out = await recapMatch(stub, rovers, undefined);
    expect(out.guardrail.passed).toBe(true);
    expect(out.tone).toEqual({ tone: "ok", score: 0.8, reason: "warm" });
  });
});
