import { Opik } from "opik";
import type { Span, Trace } from "opik";

import type { ChatMessage, GuardrailResult, LlmClient, LlmResult, Match, ToneResult } from "./types.js";

export const PROJECT_NAME = "opik-ts-match-recap-pipeline";

// The client batches traces/spans in memory; project name is pinned so every trace lands in one project.
export function createOpik(): Opik {
  return new Opik({ projectName: PROJECT_NAME });
}

/** One root trace per match. With OPIK_TRACK_DISABLE=true the client sends nothing. */
export function startTrace(opik: Opik, match: Match): Trace {
  return opik.trace({
    name: "match-recap",
    input: { matchId: match.id, home: match.home, away: match.away, maxWords: match.maxWords },
    metadata: { league: match.league, venue: match.venue },
  });
}

/**
 * Hand-built llm span: model, provider and token usage are what let Opik compute
 * cost server-side. Without `usage` + `model` the cost column stays empty.
 */
export async function callTracedLlm(
  parent: Trace | undefined,
  name: string,
  llm: LlmClient,
  model: string,
  messages: ChatMessage[],
): Promise<LlmResult> {
  const span: Span | undefined = parent?.span({ name, type: "llm", input: { messages }, model, provider: "openai" });
  try {
    const result = await llm.complete(model, messages);
    span
      ?.update({
        output: { text: result.text },
        model: result.model, // resolved snapshot, e.g. gpt-4o-mini-2024-07-18
        usage: {
          prompt_tokens: result.usage.promptTokens,
          completion_tokens: result.usage.completionTokens,
          total_tokens: result.usage.totalTokens,
        },
      })
      .end();
    return result;
  } catch (error) {
    // errorInfo marks the span as failed in the UI instead of leaving it open.
    span
      ?.update({
        errorInfo: {
          exceptionType: error instanceof Error ? error.name : "Error",
          message: String(error),
          traceback: error instanceof Error ? (error.stack ?? "") : "",
        },
      })
      .end();
    throw error;
  }
}

/**
 * Feedback scores on the trace: they appear as columns in the trace list and can be
 * filtered/sorted. trace.score() only queues the write, so the caller must flush().
 */
export function scoreTrace(trace: Trace | undefined, guardrail: GuardrailResult, tone: ToneResult): void {
  trace?.score({
    name: "guardrail-pass",
    value: guardrail.passed ? 1 : 0,
    reason: guardrail.passed ? "all checks passed" : guardrail.violations.join("; "),
  });
  trace?.score({ name: "tone-fit", value: tone.score, reason: `${tone.tone}: ${tone.reason}` });
}
