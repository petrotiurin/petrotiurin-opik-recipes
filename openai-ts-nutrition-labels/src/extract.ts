import type OpenAI from "openai";

export const MODEL = "gpt-4o-mini";

// A closed list keeps the names comparable: left free-form, the model writes "almonds" or
// "sesame seeds" where the label groups them as "tree nuts" and "sesame".
export const ALLERGENS = [
  "milk", "egg", "fish", "shellfish", "molluscs", "tree nuts", "peanuts", "wheat",
  "soy", "sesame", "celery", "mustard", "lupin", "sulphites",
] as const;

export interface NutritionFields {
  servingSize: string;
  calories: number;
  proteinG: number;
  sugarG: number;
  allergens: string[];
}

const SYSTEM_PROMPT = `You read photos of food nutrition labels and extract five fields.
Read only what is printed on the label; never guess a value you cannot see.

- servingSize: the serving size exactly as printed (for example "3/4 cup (30g)").
- calories: kilocalories PER SERVING. On two-column labels use the per-serving column, not per 100 g.
- proteinG: grams of protein per serving.
- sugarG: grams of TOTAL sugars per serving (not "added sugars", not carbohydrates).
- allergens: the allergens the label says the product contains, using only the
  allowed names (almonds, walnuts and cashews are "tree nuts"; sesame seeds are "sesame").
  Use an empty list when the label says it has none. Do not add allergens
  that are only mentioned as possible traces.`;

const FIELDS_SCHEMA = {
  type: "object",
  properties: {
    servingSize: { type: "string" },
    calories: { type: "number" },
    proteinG: { type: "number" },
    sugarG: { type: "number" },
    allergens: { type: "array", items: { type: "string", enum: ALLERGENS } },
  },
  required: ["servingSize", "calories", "proteinG", "sugarG", "allergens"],
  additionalProperties: false,
} as const;

/** Send one label image to the vision model and parse the strict-JSON answer. */
export async function readLabel(client: OpenAI, png: Buffer): Promise<NutritionFields> {
  const response = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: "Extract the fields from this nutrition label." },
          { type: "image_url", image_url: { url: `data:image/png;base64,${png.toString("base64")}`, detail: "high" } },
        ],
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "nutrition_fields", strict: true, schema: FIELDS_SCHEMA },
    },
  });
  return JSON.parse(response.choices[0]?.message.content ?? "{}") as NutritionFields;
}
