import { describe, expect, it, vi } from "vitest";
import { MANUAL } from "../src/manual.js";
import { SYSTEM_PROMPT, answerQuestion, client } from "../src/qa.js";
import { QUESTIONS } from "../src/questions.js";
import { checkQuotes, extractQuotes } from "../src/quotes.js";
import { GLOBAL_ASSERTIONS, buildItems } from "../src/suite.js";

describe("quotes", () => {
  it("extracts quotes and normalizes whitespace", () => {
    const answer = "Yes.\n<quote>Descale the machine\n  every 3 months</quote> and <quote>x</quote>";
    expect(extractQuotes(answer)).toEqual(["Descale the machine every 3 months", "x"]);
  });

  it("matches a quote that crosses a hard line break in the manual", () => {
    const answer = "<quote>Never operate the machine with an empty water tank.</quote>";
    expect(checkQuotes(answer, MANUAL)).toEqual([
      { quote: "Never operate the machine with an empty water tank.", found: true },
    ]);
  });

  it("flags a paraphrased quote as not found", () => {
    const [check] = checkQuotes("<quote>Descale monthly with vinegar.</quote>", MANUAL);
    expect(check?.found).toBe(false);
  });
});

describe("suite items", () => {
  it("puts the manual and question in every item and keeps item assertions", () => {
    const items = buildItems();
    expect(items).toHaveLength(QUESTIONS.length);
    expect(items.every((i) => i.data.context === MANUAL)).toBe(true);
    expect(items[1]?.assertions).toHaveLength(2);
    expect(GLOBAL_ASSERTIONS).toHaveLength(3);
  });

  it("embeds the whole manual in the system prompt", () => {
    expect(SYSTEM_PROMPT).toContain(MANUAL);
  });
});

describe("answerQuestion", () => {
  // OPIK_TRACK_DISABLE=true makes track() a pass-through, so the stubbed model call
  // runs without any Opik server.
  it("returns the model text through the track() wrapper", async () => {
    const create = vi.spyOn(client.messages, "create").mockResolvedValue({
      content: [{ type: "text", text: "Every 3 months." }],
      usage: { input_tokens: 10, output_tokens: 5 },
    } as never);
    await expect(answerQuestion("How often do I descale?")).resolves.toBe("Every 3 months.");
    expect(create).toHaveBeenCalledOnce();
  });
});
