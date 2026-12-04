import type OpenAI from "openai";
import type { Opik, Span, Trace } from "opik";
import { trackOpenAI } from "opik-openai";
import { PROMPT_NAME } from "./prompts.js";

export const MODEL = "gpt-4o-mini";

/** Minimal slice of the OpenAI client, so tests can stub it. */
export type ChatClient = Pick<OpenAI, "chat">;
export type Library = Pick<Opik, "getPrompt">;

export interface AltTextResult {
  altText: string;
  promptVersion: string;
  traceId: string;
}

export function buildMessages(systemPrompt: string, description: string) {
  return [
    { role: "system" as const, content: systemPrompt },
    { role: "user" as const, content: `Image description: ${description}` },
  ];
}

/** Write alt text with one prompt version from the library (latest when `version` is omitted). */
export async function writeAltText(
  description: string,
  deps: { openai: ChatClient; opik: Opik; library?: Library; projectName: string; parent?: Span | Trace },
  version?: string,
): Promise<AltTextResult> {
  const { openai, opik, projectName } = deps;
  const prompt = await (deps.library ?? opik).getPrompt({ name: PROMPT_NAME, version, projectName });
  if (!prompt) throw new Error(`Prompt '${PROMPT_NAME}' ${version ?? ""} not found: run the demo first`);

  const metadata = { prompt_name: PROMPT_NAME, prompt_version: prompt.version, prompt_commit: prompt.commit };
  // Standalone calls get their own trace. Inside a suite run, the completion nests under the
  // run's existing trace instead, so each run is one trace holding the llm span and the judge.
  // Either way prompt_version and prompt_commit land in metadata, so you can tell which wording made a reply.
  const own = deps.parent ? undefined : opik.trace({ name: "write-alt-text", projectName, input: { description }, metadata });
  const parent = deps.parent ?? own!;
  if (deps.parent) deps.parent.update({ metadata });
  // parent: nests the completion as an llm span (model, tokens, cost) under that trace or span;
  // without it trackOpenAI would open a separate trace for every call.
  const traced = trackOpenAI(openai as OpenAI, { client: opik, parent, generationName: "alt-text-completion" });
  const response = await traced.chat.completions.create({
    model: MODEL,
    temperature: 0,
    messages: buildMessages(prompt.prompt, description),
  });
  const altText = (response.choices[0]?.message.content ?? "").trim();
  own?.update({ output: { alt_text: altText } });
  own?.end();
  // Pitfall: the id lives on trace.data.id, not trace.id.
  return { altText, promptVersion: prompt.version ?? "latest", traceId: (own ?? deps.parent!).data.id };
}
