import { Opik } from "opik";
import type { Span as OpikSpan, Trace as OpikTrace } from "opik";
import type { Span, Trace, TracingProcessor } from "@openai/agents";

type OpikSpanType = "general" | "llm" | "tool" | "guardrail";

export interface MappedSpan {
  name: string;
  type: OpikSpanType;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  model?: string;
  provider?: string;
  usage?: Record<string, number>;
}

const parseJson = (s: unknown): unknown => {
  if (typeof s !== "string") return s;
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
};

/** Translate one Agents SDK span payload into the Opik span fields we log. */
export function mapSpanData(data: any): MappedSpan {
  switch (data.type) {
    case "function": // a tool call: exact arguments in, tool result out
      return { name: data.name, type: "tool", input: { arguments: parseJson(data.input) }, output: { result: parseJson(data.output) } };
    case "handoff":
      return {
        name: `Handoff: ${data.from_agent} -> ${data.to_agent}`,
        type: "general",
        input: { from_agent: data.from_agent },
        output: { to_agent: data.to_agent },
      };
    case "response": {
      const r = data._response ?? {};
      const u = r.usage;
      return {
        name: "LLM call",
        type: "llm",
        input: { messages: data._input },
        output: { output: r.output },
        model: r.model,
        provider: "openai",
        usage: u
          ? { prompt_tokens: u.input_tokens, completion_tokens: u.output_tokens, total_tokens: u.total_tokens }
          : undefined,
      };
    }
    case "generation": {
      const u = data.usage;
      return {
        name: "LLM call",
        type: "llm",
        input: { messages: data.input },
        output: { output: data.output },
        model: data.model,
        provider: "openai",
        usage: u
          ? {
              prompt_tokens: u.input_tokens ?? 0,
              completion_tokens: u.output_tokens ?? 0,
              total_tokens: (u.input_tokens ?? 0) + (u.output_tokens ?? 0),
            }
          : undefined,
      };
    }
    case "guardrail":
      return { name: data.name, type: "guardrail", output: { triggered: data.triggered } };
    case "agent":
      return { name: data.name, type: "general", input: { tools: data.tools, handoffs: data.handoffs } };
    case "turn":
      return { name: `Turn ${data.turn} (${data.agent_name})`, type: "general" };
    case "task":
      return { name: data.name ?? "Task", type: "general" };
    default:
      return { name: String(data.type), type: "general" };
  }
}

/**
 * Opik has no TypeScript integration for the Agents SDK, so this TracingProcessor
 * mirrors the SDK's own trace/span tree into the Opik client by hand.
 */
export class OpikAgentsProcessor implements TracingProcessor {
  private traces = new Map<string, OpikTrace>();
  private spans = new Map<string, OpikSpan>();

  // The client sends to the project named here; every trace lands in it.
  constructor(private client: Opik) {}

  async onTraceStart(trace: Trace): Promise<void> {
    // One Opik trace per Agents trace (one per student turn).
    this.traces.set(trace.traceId, this.client.trace({ name: trace.name, startTime: new Date() }));
  }

  async onTraceEnd(trace: Trace): Promise<void> {
    this.traces.get(trace.traceId)?.end();
    this.traces.delete(trace.traceId);
  }

  async onSpanStart(span: Span<any>): Promise<void> {
    const parent = (span.parentId && this.spans.get(span.parentId)) || this.traces.get(span.traceId);
    if (!parent) return;
    const m = mapSpanData(span.spanData);
    // Creating the span under its parent is what keeps handoffs and tool calls nested in the tree.
    this.spans.set(span.spanId, parent.span({ name: m.name, type: m.type, startTime: new Date() }));
  }

  async onSpanEnd(span: Span<any>): Promise<void> {
    const opikSpan = this.spans.get(span.spanId);
    if (!opikSpan) return;
    const m = mapSpanData(span.spanData);
    // model + provider + usage on an llm span is what lets Opik compute token counts and cost.
    opikSpan
      .update({
        name: m.name,
        input: m.input,
        output: m.output,
        model: m.model,
        provider: m.provider,
        usage: m.usage,
        errorInfo: span.error ? { exceptionType: "AgentsError", message: span.error.message, traceback: "" } : undefined,
      })
      .end();
    this.spans.delete(span.spanId);
  }

  async shutdown(): Promise<void> {
    await this.client.flush();
  }

  async forceFlush(): Promise<void> {
    await this.client.flush();
  }
}
