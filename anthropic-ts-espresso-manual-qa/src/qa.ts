import "./env.js";
import Anthropic from "@anthropic-ai/sdk";
import { track } from "opik";
import { MANUAL } from "./manual.js";
import { PROJECT_NAME, logLlmSpan } from "./tracing.js";

export const MODEL = "claude-haiku-4-5";

export const SYSTEM_PROMPT = `You answer questions about the Brewmaster Corvina S2 \
espresso machine, using its owner's manual reproduced in full below.

Rules:
- Answer only from the manual. If the manual does not cover the question, say so \
plainly instead of guessing.
- Every factual claim in your answer must be backed by a citation: a verbatim \
excerpt from the manual wrapped in <quote>...</quote> tags, copied \
character-for-character.
- Keep answers short: the answer first, then the supporting quote(s).

<manual>
${MANUAL}
</manual>`;

export const client = new Anthropic();

/**
 * Answer one manual question with mandatory quoted citations.
 * track() makes each call a trace named answer_question. Its type is "general" (the default is
 * "llm"), so the wrapper is not counted as a second, cost-less llm span beside the real one.
 */
export const answerQuestion = track(
  { name: "answer_question", type: "general", projectName: PROJECT_NAME },
  async (question: string): Promise<string> => {
    const params = {
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user" as const, content: question }],
    };
    const response = await client.messages.create(params);
    const block = response.content[0];
    const text = block?.type === "text" ? block.text : "";
    logLlmSpan({
      model: MODEL,
      input: { question },
      output: { text },
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    });
    return text;
  },
) as (question: string) => Promise<string>;
