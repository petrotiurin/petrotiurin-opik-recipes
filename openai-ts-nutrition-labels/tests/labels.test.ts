import { describe, expect, it, vi } from "vitest";
import type OpenAI from "openai";
import { LABELS } from "../src/labels.js";
import { renderLabel } from "../src/render.js";
import { ALLERGENS, readLabel, type NutritionFields } from "../src/extract.js";
import { checkFields, fieldsCorrect } from "../src/score.js";
import { SUITE_ITEMS } from "../src/suite.js";
import { createLabelReader, labelInput } from "../src/tracing.js";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

/** A stand-in for the OpenAI client that records the request and returns canned JSON. */
function stubClient(fields: Partial<NutritionFields>) {
  const create = vi.fn().mockResolvedValue({ choices: [{ message: { content: JSON.stringify(fields) } }] });
  return { client: { chat: { completions: { create } } } as unknown as OpenAI, create };
}

const oat = LABELS[0]!;
const perfect: NutritionFields = { servingSize: "3/4 cup (30g)", calories: 120, proteinG: 3, sugarG: 6, allergens: ["wheat", "tree nuts"] };

describe("label rendering", () => {
  it("draws every label as a PNG, identically on each run", () => {
    for (const spec of LABELS) {
      const a = renderLabel(spec);
      expect([...a.subarray(0, 4)]).toEqual(PNG_MAGIC);
      expect(a.equals(renderLabel(spec))).toBe(true);
    }
  });

  it("keeps the expected values and the suite in step", () => {
    const ids = LABELS.map((l) => l.id);
    expect(SUITE_ITEMS.map((i) => i.data.labelId)).toEqual(ids);
    for (const spec of LABELS) for (const a of spec.allergens) expect(ALLERGENS).toContain(a);
  });
});

describe("field checks", () => {
  it("accepts a correct extraction", () => {
    expect(fieldsCorrect(checkFields(oat, perfect))).toBe(5);
  });

  it("flags each wrong field and ignores allergen order", () => {
    const wrong = { ...perfect, calories: 210, allergens: ["tree nuts", "milk"] };
    const checks = checkFields(oat, wrong);
    expect(checks.calories).toBe(false);
    expect(checks.allergens).toBe(false);
    expect(checkFields(oat, { ...perfect, allergens: ["tree nuts", "wheat"] }).allergens).toBe(true);
  });

  it("treats an empty allergen list as correct only for allergen-free labels", () => {
    const cider = LABELS.find((l) => l.id === "04-clearwater-cider")!;
    expect(checkFields(cider, { ...perfect, allergens: [] }).allergens).toBe(true);
    expect(checkFields(oat, { ...perfect, allergens: [] }).allergens).toBe(false);
  });
});

describe("extraction", () => {
  it("sends the image as a data URL and parses the JSON answer", async () => {
    const { client, create } = stubClient(perfect);
    const got = await readLabel(client, renderLabel(oat));
    expect(got).toEqual(perfect);
    const request = create.mock.calls[0]![0];
    expect(JSON.stringify(request.messages)).toContain("data:image/png;base64,");
    expect(request.response_format.json_schema.strict).toBe(true);
  });

  it("runs through the traced wrapper with Opik tracking disabled", async () => {
    const { client, create } = stubClient(perfect);
    const readTraced = createLabelReader(client);
    expect(await readTraced(labelInput(oat))).toEqual(perfect);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
