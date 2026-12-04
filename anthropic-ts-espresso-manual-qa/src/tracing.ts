import "./env.js";
import { Opik, getTrackContext } from "opik";

export const PROJECT_NAME = "anthropic-ts-espresso-manual-qa";

// One client, pinned to this project: the default project in ~/.opik.config is never used.
// It reads OPIK_URL_OVERRIDE / OPIK_WORKSPACE / OPIK_API_KEY from the environment.
export const opik = new Opik({ projectName: PROJECT_NAME });

interface LlmCall {
  model: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  inputTokens: number;
  outputTokens: number;
}

/**
 * The TypeScript SDK has no Anthropic wrapper, so each completion is logged by hand as an
 * `llm` span under the enclosing tracked function. The `provider`, `model` and `usage`
 * fields are what let Opik compute token counts and cost; without them the span shows none.
 * Does nothing when tracking is disabled or there is no enclosing trace.
 */
export function logLlmSpan(call: LlmCall): void {
  const parent = getTrackContext()?.span;
  if (!parent) return;
  const span = parent.span({
    name: "anthropic.messages.create",
    type: "llm",
    provider: "anthropic",
    model: call.model,
    input: call.input,
    output: call.output,
    usage: {
      prompt_tokens: call.inputTokens,
      completion_tokens: call.outputTokens,
      total_tokens: call.inputTokens + call.outputTokens,
    },
  });
  span.end();
}
