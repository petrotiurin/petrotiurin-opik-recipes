import { describe, expect, it } from "vitest";
import { mapToGenAI, providerOf, modelOf } from "../src/mapping.ts";

describe("mapToGenAI", () => {
  it("copies VoltAgent llm attributes to gen_ai.*", () => {
    const attrs = mapToGenAI({
      "span.type": "llm",
      "llm.model": "openai/gpt-4o-mini",
            "llm.usage.prompt_tokens": 120,
      "llm.usage.completion_tokens": 30,
      "llm.usage.total_tokens": 150,
    });
    expect(attrs["gen_ai.request.model"]).toBe("gpt-4o-mini");
    expect(attrs["gen_ai.provider.name"]).toBe("openai");
    expect(attrs["gen_ai.usage.prompt_tokens"]).toBe(120);
    expect(attrs["gen_ai.usage.total_tokens"]).toBe(150);
  });

  it("infers the provider from the model name when llm.provider is missing", () => {
    expect(providerOf({ "llm.model": "gpt-4o-mini" })).toBe("openai");
    expect(providerOf({ "llm.model": "claude-haiku-4-5" })).toBe("anthropic");
    expect(providerOf({ "llm.model": "mystery-1" })).toBeUndefined();
    expect(modelOf({ "llm.model": "openai/gpt-4o-mini" })).toBe("gpt-4o-mini");
  });

  it("moves tool input to gen_ai.tool.call.arguments and drops the schema dump", () => {
    const attrs = mapToGenAI({ "span.type": "tool", input: '{"confirmation_id":"SM-4201"}', "tool.parameters": "{...}" });
    expect(attrs["gen_ai.tool.call.arguments"]).toBe('{"confirmation_id":"SM-4201"}');
    expect(attrs).not.toHaveProperty("input");
    expect(attrs).not.toHaveProperty("tool.parameters");
  });

  it("leaves other spans untouched", () => {
    expect(mapToGenAI({ "span.type": "agent", foo: 1 })).toEqual({ "span.type": "agent", foo: 1 });
  });
});
