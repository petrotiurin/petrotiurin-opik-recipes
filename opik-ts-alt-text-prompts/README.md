# opik-ts-alt-text-prompts

*Alt text written by a prompt that lives in Opik's prompt library: v1 fails the test suite, v2 passes it.*

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat&logo=typescript&logoColor=white)
![Opik SDK](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)
![OpenAI](https://img.shields.io/badge/openai-6.x-412991?style=flat&logo=openai&logoColor=white)

Good alt text is short, leads with what matters, drops "image of" and quotes any words printed on the image. First-draft prompts rarely do any of that, and when someone edits a prompt in place you cannot tell afterwards which wording was live when a bad caption shipped. This example keeps the prompt in Opik's prompt library, saves the fix as a new immutable version, and runs the same test suite against both so the improvement shows up as a number.

## What you'll build

A small TypeScript app that turns a one-line description of a fictional image ("Bar chart titled 'Tea Sales 2025'...") into alt text with `gpt-4o-mini`. No real images are involved, only text briefs.

- The system prompt is registered as `alt-text-writer` in the prompt library twice. **v1** asks the model to "describe the image thoroughly". **v2** adds the accessibility rules: one sentence, at most 125 characters, no filler, quote on-image text exactly.
- At call time the app fetches the prompt from the library by name and version, so changing it in Opik changes the app without a deploy.
- A test suite, `alt-text-quality`, holds five briefs, three suite-wide assertions checked by an LLM judge, and an extra assertion on three of the items. Each item runs three times and must pass at least twice, which absorbs judge noise.
- The suite runs once per prompt version, producing two experiments, each linked to the prompt version it tested.

Everything uses the Opik TypeScript SDK (`opik`, `opik-openai`) and the OpenAI SDK. No agent framework.

## See it in Opik

Open the **opik-ts-alt-text-prompts** project.

- **Prompts**: `alt-text-writer` has exactly two versions, v1 and v2. Open it and use the version comparison to see the diff: v2 adds the rule list (125 characters, no "image of", quote visible text) on top of v1's two lines.
- **Experiments**: two runs, `alt-text-writer-v1` and `alt-text-writer-v2`, on the dataset `alt-text-quality`. v1 passes **0 of 5** items; v2 passes **5 of 5**. Each run shows 15 samples (5 items x 3 runs) and the per-assertion scores. v1's replies are paragraphs of 650 to 1,500 characters opening with "The image features...", far over the 125-character limit. v2's replies are 87 to 118 characters, e.g. `'Dark mode' toggle is switched on with a 'Save changes' button at the bottom of the phone settings screen.`
- **Traces**: 31 traces. 30 are `evaluation_task` traces, one per suite run, each holding an `llm_task` span, the `alt-text-completion` llm span (model, tokens, cost) from the app, the judge's `model.generateText` llm span, and `llm_judge` / `metrics_calculation` spans. The metadata of those traces lists the `alt-text-writer` prompt and version that was used. The 31st is a standalone `write-alt-text` trace from the single demo call, with `prompt_version` and `prompt_commit` in its metadata.
- Every llm span has a non-null cost. A full run costs under one cent.

## Run it yourself

1. Install: `npm install`
2. Configure: `cp .env.example .env` and set `OPENAI_API_KEY`. The same file points at your Opik: `OPIK_URL_OVERRIDE` (default for a local install is `http://localhost:5173/api/`) and `OPIK_WORKSPACE` (`default`). `OPIK_API_KEY` is only needed for authenticated deployments such as Opik Cloud.
3. Run: `npm run demo` (under a minute). It registers the prompt versions, makes one call, runs the suite against v1 then v2, and prints the pass rates plus a link to the runs.
4. Open the project in Opik as described above.
5. Offline tests, no keys needed: `OPIK_TRACK_DISABLE=true npm test`. `OPIK_TRACK_DISABLE=true` is the SDK's switch that turns tracing off; the traced function still runs, it just sends nothing.

Re-running is safe for the prompt library (it stays at v1 and v2) and for the suite items, but each run adds two more experiments and their traces.

## Poke around

- Add a v3 to `VERSIONS` in `src/prompts.ts` (for example, "end with the subject's colour") and add its version name to the loop in `src/main.ts`. The library gains a v3 and a third experiment appears.
- Delete the "125 characters" rule from v2 and re-run. The length assertion starts failing while the filler and quoting ones keep passing, which tells you which rule carried the score.
- Add a brief in `src/data.ts` whose image contains printed text, plus a `mustMention` for it.
- Edit v2 in the Opik UI, then call `writeAltText` without a version: the app picks up the new latest version with no code change.

## Gotchas we hit

**The prompt library grows to v3, v4... when you re-run.** `createPrompt` only compares against the latest version, so on a second run v1's text differs from the latest (v2) and is saved again as a new version. Look each version up first and create it only when missing:

```ts
const existing = await opik.getPrompt({ name, version, projectName });
if (!existing) await opik.createPrompt({ name, prompt: text, projectName });
```

**`Cannot deserialize value of type java.util.UUID from String "tea-sales-chart"` (HTTP 400) on `suite.insert`.** A test suite item's `data.id` is reserved for the dataset item id and must be a UUID. Use another key for your own identifier, here `brief`.

**`changeDescription` on `createPrompt` is accepted but never stored.** In 2.4.7 the version is created without it, so `getVersions()` returns `changeDescription: undefined`. Don't rely on it; the diff view of the template text is what shows what changed.

**`ERESOLVE ... peer opik@"^1.8.61" from opik-openai@2.4.7` on `npm install`.** `opik-openai` declares a stale peer range for `opik`. It also needs `openai` 6 or newer. Pin both and tell npm to reuse your `opik`:

```json
"overrides": { "opik-openai": { "opik": "$opik" } }
```

## How it's put together

- `src/prompts.ts`: the two prompt versions, the idempotent `ensurePromptVersions`, and the suite-wide assertions.
- `src/altText.ts`: `writeAltText` fetches a prompt version, opens the trace, and calls the model through `trackOpenAI`.
- `src/data.ts`: five fictional image briefs, three with an extra per-item assertion.
- `src/main.ts`: registers prompts, makes one call, builds the suite, runs it per version and prints the comparison.
- `tests/altText.test.ts`: vitest, offline: prompt registration is idempotent, v2 differs from v1, suite data shape, message building, and a traced `writeAltText` call with tracking disabled and a stubbed model.

---

*built with Opik · inspired by Opik's examples and documentation*
