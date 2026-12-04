import type { TestSuiteItem } from "opik";

// Plain-English rules the LLM judge checks on every extraction. Each sentence becomes one
// pass/fail assertion row in the Opik test-suite run.
export const GLOBAL_ASSERTIONS = [
  "The output has all five fields (servingSize, calories, proteinG, sugarG, allergens) and servingSize is not empty",
  "calories, proteinG and sugarG are numbers, not strings or units",
  "allergens is a list of short allergen names, with no sentences and no 'contains' prefix",
];

// The expected values live only in the assertions, so the judge compares the model's output
// to them. The image itself is rendered from the label id when the task runs.
export const SUITE_ITEMS: TestSuiteItem[] = [
  {
    data: { labelId: "01-oat-crunch", note: "clean US vertical panel" },
    assertions: [
      "servingSize mentions 30g and calories is 120",
      "proteinG is 3, sugarG is 6, and the allergens are wheat and tree nuts (almonds count as tree nuts), nothing else",
    ],
  },
  {
    data: { labelId: "02-rye-crispbread", note: "two columns: per 100 g and per serving" },
    assertions: [
      "servingSize mentions 22g and calories is 78 (the per-serving column, not the 355 per 100 g)",
      "proteinG is 2.1, sugarG is 0.9, and the allergens are wheat and sesame (sesame seeds count as sesame), nothing else",
    ],
  },
  {
    data: { labelId: "03-juniper-bar", note: "landscape strip of boxes" },
    assertions: [
      "servingSize mentions 45g and calories is 190",
      "proteinG is 8, sugarG is 11, and the allergens are peanuts, milk and soy, nothing else",
    ],
  },
  {
    data: { labelId: "04-clearwater-cider", note: "added sugars line, no allergens" },
    assertions: [
      "servingSize mentions 355 mL and calories is 140",
      "proteinG is 0, sugarG is 33 (total sugars, not the 12 g of added sugars), and the allergens list is empty",
    ],
  },
  {
    data: { labelId: "05-brittle-smudged", note: "hard: ink smudge over calories and sugars" },
    assertions: [
      "servingSize mentions 40g and calories is 210",
      "proteinG is 4, sugarG is 17, and the allergens are peanuts, milk and soy, nothing else",
    ],
  },
  {
    data: { labelId: "06-lentil-soup-rotated", note: "hard: rotated 14 degrees, dim and soft" },
    assertions: [
      "servingSize mentions 300g and calories is 165 (the per-serving column, not the 55 per 100 g)",
      "proteinG is 9.6, sugarG is 5.4, and the allergens are celery and mustard, nothing else",
    ],
  },
];
