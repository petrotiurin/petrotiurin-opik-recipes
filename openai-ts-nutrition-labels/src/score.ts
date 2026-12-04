import type { LabelSpec } from "./labels.js";
import type { NutritionFields } from "./extract.js";

export type FieldChecks = Record<keyof NutritionFields, boolean>;

const squash = (s: string): string => s.toLowerCase().replace(/\s+/g, "");

/** Field-by-field comparison of an extraction with the label's ground truth. */
export function checkFields(spec: LabelSpec, got: NutritionFields): FieldChecks {
  const want = new Set(spec.allergens);
  const have = new Set(got.allergens ?? []);
  return {
    servingSize: squash(String(got.servingSize ?? "")).includes(spec.servingKey),
    calories: got.calories === spec.calories,
    proteinG: Math.abs(got.proteinG - spec.proteinG) < 0.05,
    sugarG: Math.abs(got.sugarG - spec.sugarG) < 0.05,
    allergens: want.size === have.size && [...want].every((a) => have.has(a)),
  };
}

export const fieldsCorrect = (checks: FieldChecks): number => Object.values(checks).filter(Boolean).length;
