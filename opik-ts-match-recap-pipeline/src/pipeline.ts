import {
  DRAFT_MODEL,
  TONE_MODEL,
  buildDraftMessages,
  buildToneMessages,
  checkRecap,
  parseTone,
} from "./stages.js";
import type { GuardrailResult, LlmClient, Match, ToneResult } from "./types.js";

export interface RecapResult {
  recap: string;
  guardrail: GuardrailResult;
  tone: ToneResult;
}

/** box score -> draft (LLM) -> length/format guardrail -> tone check (LLM). */
export async function recapMatch(llm: LlmClient, match: Match): Promise<RecapResult> {
  const draft = await llm.complete(DRAFT_MODEL, buildDraftMessages(match));
  const recap = draft.text.trim();

  const guardrail = checkRecap(match, recap);

  const toneRaw = await llm.complete(TONE_MODEL, buildToneMessages(recap));
  const tone = parseTone(toneRaw.text);

  return { recap, guardrail, tone };
}
