import { describe, expect, it } from "vitest";
import { Opik } from "opik";
import { buildMessages, writeAltText, type ChatClient } from "../src/altText.js";
import { BRIEFS } from "../src/data.js";
import { ASSERTIONS, ensurePromptVersions, PROMPT_V1, PROMPT_V2, VERSIONS, type PromptLibrary } from "../src/prompts.js";

// In-memory stand-in for the prompt library with the same "dedupe against latest" rule.
function fakeLibrary(): PromptLibrary & { store: { version: string; prompt: string }[] } {
  const store: { version: string; prompt: string }[] = [];
  return {
    store,
    getPrompt: async ({ version }: { version?: string }) =>
      (version ? store.find((p) => p.version === version) : store.at(-1)) ?? null,
    createPrompt: async ({ prompt }: { prompt: string }) => {
      if (store.at(-1)?.prompt !== prompt) store.push({ version: `v${store.length + 1}`, prompt });
      return store.at(-1);
    },
  } as unknown as PromptLibrary & { store: { version: string; prompt: string }[] };
}

describe("prompt versions", () => {
  it("registers v1 then v2, and re-running adds nothing", async () => {
    const lib = fakeLibrary();
    await ensurePromptVersions(lib, "p");
    await ensurePromptVersions(lib, "p");
    expect(lib.store.map((p) => p.version)).toEqual(["v1", "v2"]);
  });

  it("v2 adds the rules that v1 lacks", () => {
    expect(VERSIONS.map((v) => v.text)).toEqual([PROMPT_V1, PROMPT_V2]);
    expect(PROMPT_V1).not.toContain("125");
    expect(PROMPT_V2).toContain("125");
  });
});

describe("suite data", () => {
  it("has five briefs, unique ids, and three suite-wide assertions", () => {
    expect(new Set(BRIEFS.map((b) => b.id)).size).toBe(5);
    expect(ASSERTIONS).toHaveLength(3);
  });

  it("puts the description in the user message", () => {
    const msgs = buildMessages("sys", "a red kite");
    expect(msgs[0]).toEqual({ role: "system", content: "sys" });
    expect(msgs[1]?.content).toContain("a red kite");
  });
});

describe("writeAltText", () => {
  it("uses the requested prompt version, with tracking disabled", async () => {
    // Run with OPIK_TRACK_DISABLE=true: the traced path executes but sends nothing to Opik.
    const lib = fakeLibrary();
    await ensurePromptVersions(lib, "p");
    let systemSeen = "";
    const openai = {
      chat: {
        completions: {
          create: async (req: { messages: { content: string }[] }) => {
            systemSeen = req.messages[0]!.content;
            return { choices: [{ message: { content: "Bar chart 'Tea Sales 2025': Q3 peaks at 260 cups." } }] };
          },
        },
      },
    } as unknown as ChatClient;
    const opik = new Opik({ projectName: "test" });
    const out = await writeAltText(BRIEFS[0]!.description, { openai, opik, library: lib as never, projectName: "test" }, "v1");
    expect(systemSeen).toBe(PROMPT_V1);
    expect(out.altText).toContain("Q3");
    expect(out.promptVersion).toBe("v1");
  });
});
