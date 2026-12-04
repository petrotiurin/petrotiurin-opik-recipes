import "./env.js";
import Anthropic from "@anthropic-ai/sdk";
import { MANUAL } from "./manual.js";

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

/** Answer one manual question with mandatory quoted citations. */
export async function answerQuestion(question: string): Promise<string> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: question }],
  });
  const block = response.content[0];
  return block?.type === "text" ? block.text : "";
}
