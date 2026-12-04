import type {
  ChatMessage,
  GuardrailResult,
  Match,
  ToneResult,
} from "./types.js";

export const DRAFT_MODEL = "gpt-4o-mini";
export const TONE_MODEL = "gpt-4.1-mini";

const DRAFT_SYSTEM = `You write short match recaps for a friendly amateur football league's newsletter.
Use only the facts in the box score. Mention both team names and the final score.
Plain prose, one paragraph, no headings or bullet points.`;

const TONE_SYSTEM = `You review amateur-league match recaps. The league wants a warm, upbeat voice
that never mocks players or teams, even after a heavy defeat.
Reply with JSON only: {"tone": "ok" | "too_harsh" | "too_flat", "score": 0.0-1.0, "reason": "one sentence"}
where score is how well the recap fits the league voice.`;

/** Render the box score as the prompt for the drafting model. */
export function buildDraftMessages(match: Match): ChatMessage[] {
  const events = match.events
    .map((e) => `${e.minute}' ${e.kind} - ${e.player} (${e.team})`)
    .join("\n");
  const user = `${match.league} at ${match.venue}
${match.home.name} ${match.home.score} - ${match.away.score} ${match.away.name}
Events:
${events}

Write the recap in at most ${match.maxWords} words.`;
  return [
    { role: "system", content: DRAFT_SYSTEM },
    { role: "user", content: user },
  ];
}

export function buildToneMessages(recap: string): ChatMessage[] {
  return [
    { role: "system", content: TONE_SYSTEM },
    { role: "user", content: recap },
  ];
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Deterministic checks: length budget, no markdown, names and score present. */
export function checkRecap(match: Match, recap: string): GuardrailResult {
  const wordCount = countWords(recap);
  const violations: string[] = [];
  if (wordCount > match.maxWords) {
    violations.push(`too long: ${wordCount} words, budget is ${match.maxWords}`);
  }
  if (/^\s*(#|[-*] )/m.test(recap) || recap.includes("**")) {
    violations.push("contains markdown formatting");
  }
  for (const team of [match.home.name, match.away.name]) {
    if (!recap.includes(team)) violations.push(`missing team name: ${team}`);
  }
  const score = new RegExp(`\\b${match.home.score}\\s*[-–]\\s*${match.away.score}\\b`);
  const reversed = new RegExp(`\\b${match.away.score}\\s*[-–]\\s*${match.home.score}\\b`);
  if (!score.test(recap) && !reversed.test(recap)) {
    violations.push(`final score ${match.home.score}-${match.away.score} not stated`);
  }
  return { passed: violations.length === 0, wordCount, violations };
}

export function parseTone(raw: string): ToneResult {
  // Models sometimes wrap JSON in a code fence; keep only the object.
  const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
  const parsed = JSON.parse(json) as Partial<ToneResult>;
  const tone = parsed.tone === "too_harsh" || parsed.tone === "too_flat" ? parsed.tone : "ok";
  const score = Math.min(1, Math.max(0, Number(parsed.score ?? 0)));
  return { tone, score, reason: String(parsed.reason ?? "") };
}
