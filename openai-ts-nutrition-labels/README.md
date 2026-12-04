<div align="center">

# Read the Label, Keep the Photo

**`openai-ts-nutrition-labels`**

*A vision model reads a nutrition label. Opik keeps the label next to the answer, so a wrong number is a ten-second diagnosis.*

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)
![OpenAI](https://img.shields.io/badge/openai-6.x-412991?style=flat&logo=openai&logoColor=white)
[![Opik](https://img.shields.io/badge/Opik-2.4.7-2f54eb?style=flat)](https://github.com/comet-ml/opik)

</div>

---

When a vision model reports `"proteinG": 24` for a soup that has 9.6 g of protein,
the text of your prompt tells you nothing. The question is what the model *saw*:
a blurry photo, a crooked angle, two columns of numbers, or a clean label it simply
misread. That answer lives in the pixels, so the pixels have to be stored with the
trace. This example reads nutrition labels with `gpt-4o-mini` and logs every label
image to Opik as a real attachment, then grades the extractions with an Opik test
suite that fails honestly on the hard labels.

## What you'll build

A TypeScript pipeline that extracts five typed fields from a label image: serving
size, calories, protein, total sugars and allergens.

- **Labels drawn at run time.** `src/render.ts` paints six fictional products with
  `@napi-rs/canvas` from the ground truth in `src/labels.ts`. Nothing is
  downloaded and no image is committed; the same spec gives the same pixels each run.
  Four are clean-but-different layouts (a US vertical panel, a two-column
  per-100 g / per-serving table, a landscape strip of boxes, and a cider label with an
  "added sugars" line and no allergens). Two are hard: a label with an ink smudge over
  the calories and sugars rows, and a dim, blurry soup label rotated 14 degrees.
- **Extraction.** `readLabel` sends the PNG to `gpt-4o-mini` with a strict JSON
  schema. Allergens are a closed list, so "almonds" must come back as "tree nuts".
- **Tracing.** `opik-openai` wraps the client; a `track()` function around it opens one
  `read_label` trace per label, with the PNG attached.
- **A test suite.** The six labels become an Opik test suite. Each label has two
  plain-English assertions holding its expected values, plus three global format rules,
  and every item runs three times and must pass two.

## See it in Opik

Open the **openai-ts-nutrition-labels** project. After one run it holds 24 traces: 6
`read_label` traces from the first pass over the labels, and 18 `evaluation_task`
traces from the test suite (6 labels x 3 runs).

- **Open a `read_label` trace.** It has the `read_label` span (type `general`) with one
  child, `OpenAI.chat` (type `llm`), which shows about 14,400 prompt tokens: the
  high-detail image dominates the cost. In the trace's attachments you get the
  actual PNG the model received, e.g. a `input-attachment-...-sdk.png` of about 52 KB for
  the oat cereal label. The same image is attached to both spans.
- **Open an `evaluation_task` trace.** These come from the suite run. The image is
  attached to the nested `read_label` and `OpenAI.chat` spans rather than the
  root trace, because the root input is just the suite item.
- **Test suites tab.** Open the `openai-ts-nutrition-labels` suite and then its run,
  `nutrition-labels-gpt-4o-mini`. In the committed run 5 of 6 labels pass (pass rate
  0.83) and one fails, all three runs: the rotated lentil soup. The judge's reason reads
  like "proteinG is 24, but it should be 9.6 and sugarG is 4.2, not 5.4". Open one of
  those traces and look at the image: with the rows tilted and a wide gap between each label and its number, the model
  matched values to the wrong rows: it read the carbohydrate figure (24 g) as protein and the
  fat figure (4.2 g) as sugars. The wrong answer is a layout problem you can see in the image, not a prompt problem.
- **The smudged label passes.** The ink thumb-print over the calories is dark but
  not total, and the model read 210 kcal anyway. Make the smudge heavier in `src/render.ts`
  and re-run to find where reading breaks.

Judged runs vary, so your pass rate may differ by a label.

## Run it yourself

1. Node 20 or newer. In this folder: `npm install`
2. `cp .env.example .env` and set `OPENAI_API_KEY` (a `.env` in any parent folder works too).
3. Point the Opik SDK at your instance. For a default local install:
   `export OPIK_URL_OVERRIDE=http://localhost:5173/api/ OPIK_WORKSPACE=default`.
   `OPIK_API_KEY` is only needed for authenticated deployments such as Opik Cloud.
4. `npm run demo`: draws the labels, reads each one, runs the suite (about 50 seconds,
   roughly 5 cents).
5. Open the `openai-ts-nutrition-labels` project in Opik, then the run link printed at the end.

Optional: `npm run render` writes the six PNGs to `labels/` so you can look at them.
`npm test` runs the offline tests.

## Poke around

- Run `npm run render` and open `labels/06-lentil-soup-rotated.png`, then find its trace
  in Opik. Change `rotateDeg` in `src/labels.ts` to 4 and see whether the protein row
  gets read correctly.
- Switch `detail: "high"` to `"low"` in `src/extract.ts`. The prompt-token count on the
  `OpenAI.chat` span drops sharply; the suite shows which labels pay for it.
- Raise the alpha of the ink in `smudge()` in `src/render.ts` until the smudged label
  fails, then compare the failing trace's image with the passing one.
- Delete the `enum: ALLERGENS` line from the schema and re-run. The model starts
  answering "almonds" and "sesame seeds", and the judge fails labels it read correctly.

## Gotchas we hit

- **Symptom:** `npm install` fails with `ERESOLVE ... peer opik@"^1.8.61" from opik-openai@2.4.7`.
  **Cause:** `opik-openai` still declares a peer range for the old `opik` 1.x line.
  **Fix:** pin both to the same version and add an override in `package.json`:
  `"overrides": { "opik-openai": { "opik": "$opik" } }`. `opik-openai` also needs `openai@^6`.
- **Symptom:** the trace input is a huge base64 string and there are no attachments.
  **Cause:** the SDK only lifts base64 media into attachments above 256,000 characters
  of encoded text; a label PNG is around 70,000.
  **Fix:** set `process.env.OPIK_MIN_BASE64_EMBEDDED_ATTACHMENT_SIZE ??= "1000"` before the
  Opik client is created (see `src/env.ts`), and pass the image as a `data:image/png;base64,...`
  string in the tracked function's input.
- **Symptom:** every OpenAI call shows up as its own trace named `OpenAI.chat`, with no
  `read_label` parent. **Cause:** `trackOpenAI` does not pick up the surrounding `track()`
  context. **Fix:** wrap the client inside the tracked function with
  `trackOpenAI(client, { client: opik, parent: getTrackContext()?.span })`.
- **Symptom:** the suite fails labels whose numbers are all right, with judge reasons like
  "the allergens list includes 'sesame seeds' instead of 'sesame'". **Cause:** free-text
  allergen names; the model wrote "almonds" where the label groups them as tree nuts.
  **Fix:** a closed list in the JSON schema, `items: { type: "string", enum: ALLERGENS }`,
  and prompt wording that maps nuts to "tree nuts".
- **Symptom:** an extra `llm` span with no tokens or cost next to the real one.
  **Cause:** `track()` creates `llm` spans by default. **Fix:**
  `track({ name: "read_label", type: "general", projectName }, fn)`.

## How it's put together

- `src/labels.ts`: ground truth for the six fictional products and the effects they get.
- `src/render.ts`: draws a label to PNG bytes (three layouts, smudge, rotation, dimming).
- `src/render-cli.ts`: `npm run render`, writes the PNGs to `labels/` for viewing.
- `src/extract.ts`: system prompt, strict JSON schema, allergen list, and `readLabel`.
- `src/score.ts`: local field-by-field check of an extraction against the truth.
- `src/tracing.ts`: the project-pinned Opik client and the traced `read_label` function.
- `src/suite.ts`: global assertions and the six items with their expected values.
- `src/main.ts`: first pass over the labels, test-suite creation, `runTests`, summary, flush.
- `src/env.ts`: loads the nearest `.env` without overriding the shell; lowers the attachment threshold.
- `tests/labels.test.ts`: offline vitest tests with a stubbed OpenAI client. `vitest.config.ts`
  sets `OPIK_TRACK_DISABLE=true`, the SDK's switch for turning tracing off, so tests send nothing.

---

*built with Opik · inspired by Opik's examples and documentation*
