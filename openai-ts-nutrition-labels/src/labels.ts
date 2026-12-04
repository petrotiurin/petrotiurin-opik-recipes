/** The ground truth for every fictional product; the image is drawn from it and the answers are checked against it. */
export type Layout = "us-vertical" | "eu-table" | "strip";

export interface LabelSpec {
  id: string;
  product: string;
  layout: Layout;
  /** Why this label is difficult, or null for a clean one. */
  hard: string | null;
  servingPrinted: string;
  /** The part of the serving size a correct answer must contain, lowercase, no spaces. */
  servingKey: string;
  calories: number;
  proteinG: number;
  sugarG: number;
  addedSugarG?: number;
  fatG: number;
  sodiumMg: number;
  carbsG: number;
  /** Canonical lowercase names expected in the extracted `allergens` list. */
  allergens: string[];
  /** How the allergen statement is printed on the pack. */
  allergenPrinted: string;
  /** Per-100 g figures, printed on EU-style labels next to the per-serving column. */
  per100?: { calories: number; proteinG: number; sugarG: number };
  effects?: { rotateDeg?: number; smudge?: boolean; dim?: boolean };
}

export const LABELS: LabelSpec[] = [
  {
    id: "01-oat-crunch",
    product: "Mossy Oat Crunch",
    layout: "us-vertical",
    hard: null,
    servingPrinted: "3/4 cup (30g)",
    servingKey: "30g",
    calories: 120,
    proteinG: 3,
    sugarG: 6,
    fatG: 2,
    sodiumMg: 150,
    carbsG: 23,
    allergens: ["wheat", "tree nuts"],
    allergenPrinted: "CONTAINS: WHEAT, ALMONDS.",
  },
  {
    id: "02-rye-crispbread",
    product: "Fjordkorn Rye Crispbread",
    layout: "eu-table",
    hard: "Two number columns (per 100 g and per serving); the answer must come from the per-serving one",
    servingPrinted: "2 slices (22 g)",
    servingKey: "22g",
    calories: 78,
    proteinG: 2.1,
    sugarG: 0.9,
    fatG: 0.7,
    sodiumMg: 160,
    carbsG: 15,
    allergens: ["wheat", "sesame"],
    allergenPrinted: "Allergens: wheat (rye flour may contain traces), sesame seeds.",
    per100: { calories: 355, proteinG: 9.5, sugarG: 4.1 },
  },
  {
    id: "03-juniper-bar",
    product: "Juniper Trail Bar",
    layout: "strip",
    hard: "Landscape strip with no table: the values sit in one row of small boxes",
    servingPrinted: "1 bar (45 g)",
    servingKey: "45g",
    calories: 190,
    proteinG: 8,
    sugarG: 11,
    fatG: 7,
    sodiumMg: 95,
    carbsG: 24,
    allergens: ["peanuts", "milk", "soy"],
    allergenPrinted: "Contains peanuts, milk and soy.",
  },
  {
    id: "04-clearwater-cider",
    product: "Clearwater Sparkling Cider",
    layout: "us-vertical",
    hard: "Total sugars versus added sugars, and an explicit 'no allergens' statement",
    servingPrinted: "1 bottle (355 mL)",
    servingKey: "355ml",
    calories: 140,
    proteinG: 0,
    sugarG: 33,
    addedSugarG: 12,
    fatG: 0,
    sodiumMg: 10,
    carbsG: 34,
    allergens: [],
    allergenPrinted: "Contains no major allergens.",
  },
  {
    id: "05-brittle-smudged",
    product: "Pepperwick Peanut Brittle",
    layout: "us-vertical",
    hard: "Smudged: a thumb-print of ink blurs the calories and the sugars row",
    servingPrinted: "4 pieces (40g)",
    servingKey: "40g",
    calories: 210,
    proteinG: 4,
    sugarG: 17,
    fatG: 8,
    sodiumMg: 85,
    carbsG: 31,
    allergens: ["peanuts", "milk", "soy"],
    allergenPrinted: "CONTAINS: PEANUTS, MILK, SOY.",
    effects: { smudge: true },
  },
  {
    id: "06-lentil-soup-rotated",
    product: "Saffron Lentil Soup",
    layout: "eu-table",
    hard: "Photographed at an angle: rotated about 14 degrees, dim and soft",
    servingPrinted: "1 pot (300 g)",
    servingKey: "300g",
    calories: 165,
    proteinG: 9.6,
    sugarG: 5.4,
    fatG: 4.2,
    sodiumMg: 720,
    carbsG: 24,
    allergens: ["celery", "mustard"],
    allergenPrinted: "Allergens: celery, mustard.",
    per100: { calories: 55, proteinG: 3.2, sugarG: 1.8 },
    effects: { rotateDeg: 14, dim: true },
  },
];
