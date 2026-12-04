export interface DemoQuestion {
  question: string;
  /** "Game / Section" of the rulebook chunk that holds the answer; null when no rulebook covers it. */
  expected: string | null;
}

export const demoQuestions: DemoQuestion[] = [
  { question: "How many actions do I get on my turn in Lantern Heist?", expected: "Lantern Heist / Turn order" },
  { question: "Two thieves are in the same room when the Watchman arrives. Who gets Spotted?", expected: "Lantern Heist / Edge cases" },
  { question: "Can I sell goods at a port without an anchor when the tide is Low in Tidewater Merchants?", expected: "Tidewater Merchants / Tide rules" },
  { question: "What happens in Moss & Mushroom if I draw a Toadstool and have no Basket Charm?", expected: "Moss & Mushroom / Poison cards" },
  { question: "How many players can play Chess Royale?", expected: null },
];

/** True when the answer is the refusal the prompt asks for. */
export function declined(answer: string): boolean {
  return /rulebooks? (don't|do not|doesn't|does not) cover/i.test(answer);
}

/** Say which half of the pipeline to look at: the retriever span or the ChatOllama span. */
export function diagnose(expected: string | null, sources: string[], answer: string): string {
  if (expected === null) return declined(answer) ? "ok: declined" : "bad: answered with no rulebook";
  if (!sources.includes(expected)) return "retrieval miss: right chunk not in top results";
  return declined(answer) ? "generation miss: right chunk retrieved, model declined" : "ok: right chunk, answered";
}
