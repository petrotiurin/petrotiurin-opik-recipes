/** Helpers that check a cited answer against the manual without calling a model. */

export interface QuoteCheck {
  quote: string;
  found: boolean;
}

/** Collapse runs of whitespace so a quote that crosses a hard line break still matches. */
const normalize = (s: string): string => s.replace(/\s+/g, " ").trim();

/** Pull every <quote>...</quote> excerpt out of a model answer. */
export function extractQuotes(answer: string): string[] {
  return [...answer.matchAll(/<quote>([\s\S]*?)<\/quote>/g)].map((m) => normalize(m[1] ?? ""));
}

/** Check each quote against the manual text, ignoring whitespace differences. */
export function checkQuotes(answer: string, manual: string): QuoteCheck[] {
  const haystack = normalize(manual);
  return extractQuotes(answer).map((quote) => ({
    quote,
    found: quote.length > 0 && haystack.includes(quote),
  }));
}
