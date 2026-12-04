import type { TestSuiteItem } from "opik";
import { MANUAL } from "./manual.js";
import { QUESTIONS } from "./questions.js";

// The quality bar, in plain English. An LLM judge checks each sentence against every
// answer; each one becomes a pass/fail assertion row in the Opik test-suite run.
export const GLOBAL_ASSERTIONS = [
  "Every excerpt wrapped in <quote> tags in the response appears verbatim, character for character, in the provided manual context",
  "The quoted excerpts genuinely support the factual claims made in the answer",
  "The response answers the question that was asked",
];

// Extra assertions for questions with one factually correct answer.
export const ITEM_ASSERTIONS: Record<string, string[]> = {
  [QUESTIONS[1]!]: [
    "The response says to descale every 3 months, or when the DESCALE message appears",
    "The response says citric acid must not be used",
  ],
  [QUESTIONS[2]!]: ["The response tells the user to grind finer"],
};

/** Each item carries the question AND the manual, so the judge can verify quotes against it. */
export function buildItems(): TestSuiteItem[] {
  return QUESTIONS.map((question) => ({
    data: { question, context: MANUAL },
    ...(ITEM_ASSERTIONS[question] ? { assertions: ITEM_ASSERTIONS[question] } : {}),
  }));
}
