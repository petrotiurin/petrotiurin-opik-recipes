import type { Trace } from "opik";

import {
  DRAFT_MODEL,
  TONE_MODEL,
  buildDraftMessages,
  buildToneMessages,
  checkRecap,
  parseTone,
} from "./stages.js";
import { callTracedLlm, scoreTrace } from "./tracing.js";
import type { GuardrailResult, LlmClient, Match, ToneResult } from "./types.js";

export interface RecapResult {
  recap: string;
  guardrail: GuardrailResult;
  tone: ToneResult;
}

/**
 * box score -> draft (LLM) -> length/format guardrail -> tone check (LLM).
 * Pass a trace to record each stage as a span under it; omit it to run untraced.
 */
export async function recapMatch(
  llm: LlmClient,
  match: Match,
  trace?: Trace,
): Promise<RecapResult> {
  // "general" span: plain code step that produces the prompt, no model involved.
  const promptSpan = trace?.span({ name: "build-prompt", type: "general", input: { match } });
  const draftMessages = buildDraftMessages(match);
  promptSpan?.update({ output: { messages: draftMessages } }).end();

  const draft = await callTracedLlm(trace, "draft-recap", llm, DRAFT_MODEL, draftMessages);
  const recap = draft.text.trim();

  // "guardrail" span: pass/fail output shows up as its own row in the trace tree.
  const guardSpan = trace?.span({
    name: "length-format-guardrail",
    type: "guardrail",
    input: { recap, maxWords: match.maxWords },
  });
  const guardrail = checkRecap(match, recap);
  guardSpan?.update({ output: { ...guardrail } }).end();

  const toneRaw = await callTracedLlm(trace, "tone-check", llm, TONE_MODEL, buildToneMessages(recap));
  const tone = parseTone(toneRaw.text);

  scoreTrace(trace, guardrail, tone);

  // Close the root trace with the final answer and a tag you can filter on in the trace list.
  trace
    ?.update({
      output: { recap, guardrail, tone },
      tags: [guardrail.passed ? "guardrail-pass" : "guardrail-fail", `tone-${tone.tone}`],
    })
    .end();

  return { recap, guardrail, tone };
}
