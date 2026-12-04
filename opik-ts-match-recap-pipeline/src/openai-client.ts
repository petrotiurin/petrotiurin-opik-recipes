import OpenAI from "openai";
import type { ChatMessage, LlmClient, LlmResult } from "./types.js";

/** Plain OpenAI chat client (no wrapper); returns text, model and token usage. */
export function createOpenAiClient(): LlmClient {
  const openai = new OpenAI();
  return {
    async complete(model: string, messages: ChatMessage[]): Promise<LlmResult> {
      const response = await openai.chat.completions.create({
        model,
        messages,
        temperature: 0.4,
      });
      return {
        text: response.choices[0]?.message?.content ?? "",
        model: response.model,
        usage: {
          promptTokens: response.usage?.prompt_tokens ?? 0,
          completionTokens: response.usage?.completion_tokens ?? 0,
          totalTokens: response.usage?.total_tokens ?? 0,
        },
      };
    },
  };
}
