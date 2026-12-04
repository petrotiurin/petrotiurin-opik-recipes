export interface DemoQuestion {
  question: string;
  /** Game whose rulebook should supply the answer; null when no rulebook covers it. */
  game: string | null;
}

export const demoQuestions: DemoQuestion[] = [
  { question: "How many actions do I get on my turn in Lantern Heist?", game: "Lantern Heist" },
  { question: "Two thieves are in the same room when the Watchman arrives. Who gets Spotted?", game: "Lantern Heist" },
  { question: "Can I sell goods at a port without an anchor when the tide is Low in Tidewater Merchants?", game: "Tidewater Merchants" },
  { question: "What happens in Moss & Mushroom if I draw a Toadstool and have no Basket Charm?", game: "Moss & Mushroom" },
  { question: "How many players can play Chess Royale?", game: null },
];
