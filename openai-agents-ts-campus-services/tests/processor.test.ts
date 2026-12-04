import { describe, expect, it, vi } from "vitest";
import { run, withTrace, Agent } from "@openai/agents";
import { OpikAgentsProcessor, lastUserText, mapSpanData } from "../src/opikProcessor.js";

describe("mapSpanData", () => {
  it("maps tool calls to tool spans with parsed arguments and result", () => {
    const m = mapSpanData({ type: "function", name: "find_rooms", input: '{"maxRent":900}', output: '[{"id":"BIRCH-214"}]' });
    expect(m).toMatchObject({ type: "tool", name: "find_rooms", input: { arguments: { maxRent: 900 } } });
    expect(m.output).toEqual({ result: [{ id: "BIRCH-214" }] });
  });

  it("maps handoffs to general spans naming both agents", () => {
    const m = mapSpanData({ type: "handoff", from_agent: "Triage Agent", to_agent: "Housing Agent" });
    expect(m).toMatchObject({ type: "general", name: "Handoff: Triage Agent -> Housing Agent" });
  });

  it("maps responses to llm spans with usage", () => {
    const m = mapSpanData({
      type: "response",
      _input: "hi",
      _response: { model: "gpt-4o-mini", output: [], usage: { input_tokens: 10, output_tokens: 2, total_tokens: 12 } },
    });
    expect(m).toMatchObject({ type: "llm", provider: "openai", usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 } });
  });

  it("finds the last user message", () => {
    expect(lastUserText([{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }])).toBe("c");
  });
});

describe("OpikAgentsProcessor", () => {
  it("nests spans under the trace and uses groupId as threadId (fake client, no network)", async () => {
    const child = { span: vi.fn(), update: vi.fn().mockReturnThis(), end: vi.fn() };
    const trace = { span: vi.fn(() => child), end: vi.fn(), update: vi.fn(), score: vi.fn() };
    const client = { trace: vi.fn(() => trace), flush: vi.fn() };
    const p = new OpikAgentsProcessor(client as any);

    await p.onTraceStart({ traceId: "t1", name: "turn", groupId: "thread-1" } as any);
    await p.onSpanStart({ traceId: "t1", spanId: "s1", parentId: null, spanData: { type: "handoff", from_agent: "A", to_agent: "B" } } as any);
    await p.onSpanEnd({ traceId: "t1", spanId: "s1", spanData: { type: "handoff", from_agent: "A", to_agent: "B" }, error: null } as any);
    await p.onTraceEnd({ traceId: "t1" } as any);
    p.score("t1", { name: "routed_to_expected_desk", value: 1 });

    expect(client.trace).toHaveBeenCalledWith(expect.objectContaining({ threadId: "thread-1" }));
    expect(trace.span).toHaveBeenCalledWith(expect.objectContaining({ type: "general" }));
    expect(trace.score).toHaveBeenCalledWith({ name: "routed_to_expected_desk", value: 1 });
  });

  it("does not get in the way when Agents tracing is disabled", async () => {
    // vitest.config.ts sets OPENAI_AGENTS_DISABLE_TRACING, so withTrace just runs the callback.
    const out = await withTrace("noop", async () => 42);
    expect(out).toBe(42);
    expect(typeof run).toBe("function");
    expect(new Agent({ name: "x" }).name).toBe("x");
  });
});
