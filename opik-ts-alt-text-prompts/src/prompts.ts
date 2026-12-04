import type { Opik } from "opik";

export const PROMPT_NAME = "alt-text-writer";

// v1: the kind of prompt a first draft usually is. It asks for thoroughness, which
// produces paragraphs, "Image of..." openers and dropped on-image text.
export const PROMPT_V1 = `You write alt text for images on a website. You are given a short description of an image.
Describe the image thoroughly so that a screen reader user can picture every detail.`;

// v2: the same job with the accessibility rules written down.
export const PROMPT_V2 = `You write alt text for images on a website. You are given a short description of an image.

Rules:
- Reply with one sentence of at most 125 characters, and nothing else.
- Do not start with, or use, filler such as "image of", "picture of", "photo of" or "graphic of".
- Put the most important information first.
- If the image contains text (a title, a logo name, a button label), quote it exactly.
- Report what matters (the trend, the label, the subject), not every visual detail.`;

export const VERSIONS = [
  { version: "v1", text: PROMPT_V1 },
  { version: "v2", text: PROMPT_V2 },
] as const;

/** The slice of the Opik client the library code needs, so tests can stub it. */
export type PromptLibrary = Pick<Opik, "getPrompt" | "createPrompt">;

/**
 * Make sure the library holds exactly v1 and v2, in that order.
 * createPrompt only dedupes against the latest version, so a blind second run would append
 * v1 again as v3. Looking each version up first keeps re-runs from adding duplicates.
 */
export async function ensurePromptVersions(library: PromptLibrary, projectName: string): Promise<void> {
  for (const { version, text } of VERSIONS) {
    const existing = await library.getPrompt({ name: PROMPT_NAME, version, projectName });
    if (existing) continue;
    // Each createPrompt call with new text adds one immutable version to the prompt library;
    // the UI shows them as v1, v2 with a side-by-side diff.
    await library.createPrompt({ name: PROMPT_NAME, prompt: text, projectName });
  }
}

// The quality bar, written as plain-language assertions that an LLM judge checks per reply.
export const ASSERTIONS = [
  "The alt text is a single sentence of at most 125 characters.",
  "The alt text does not contain filler such as 'image of', 'picture of', 'photo of' or 'graphic of'.",
  "Any text the description says is visible in the image (a title, logo words, a button label) appears word for word in the alt text. If the description mentions no visible text, this is satisfied.",
];
