/** Fictional image descriptions: the app never sees real pixels, only a short text brief. */
export interface ImageBrief {
  id: string;
  description: string;
  /** Extra check just for this item, on top of the suite-wide rules. */
  mustMention?: string;
}

export const BRIEFS: ImageBrief[] = [
  {
    id: "tea-sales-chart",
    description:
      "Bar chart titled 'Tea Sales 2025' with four bars for quarterly cups sold: Q1 120, Q2 180, Q3 260, Q4 210. The Q3 bar is highlighted in orange.",
    mustMention: "The alt text conveys that sales peaked in Q3 (or Q3 is the highest).",
  },
  {
    id: "marlow-logo",
    description:
      "Company logo: a green bicycle wheel above the words 'Marlow Bikes'. The logo is a link to the site's home page.",
    mustMention: "The alt text includes the words 'Marlow Bikes'.",
  },
  {
    id: "sleeping-puppy",
    description:
      "Photo of a golden retriever puppy asleep on a blue rug next to a pair of muddy yellow rain boots, warm light from a window on the left.",
  },
  {
    id: "dark-mode-screenshot",
    description:
      "Screenshot of a phone settings screen: a toggle labelled 'Dark mode' is switched on, and a blue button labelled 'Save changes' sits at the bottom.",
    mustMention: "The alt text includes the label 'Dark mode'.",
  },
  {
    id: "lantern-island-map",
    description:
      "Hand-drawn map of fictional Lantern Island: a lighthouse at the north tip, a ferry dock on the east coast, and a market square in the middle of the island.",
  },
];
