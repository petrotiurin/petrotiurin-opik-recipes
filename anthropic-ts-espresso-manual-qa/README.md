<div align="center">

# Corvina S2 Manual Q&A

**`anthropic-ts-espresso-manual-qa`**

*Claude has to quote the manual, and an Opik test suite checks every quote.*

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat&logo=typescript&logoColor=white)
![Anthropic SDK](https://img.shields.io/badge/@anthropic--ai/sdk-1.x-191919?style=flat)
![Opik](https://img.shields.io/badge/opik-2.4.7-2f54eb?style=flat)

</div>

---

A support bot that answers from an owner's manual can go wrong in a quiet way: it
sounds sure, but the sentence it leans on is not in the manual. Ask about
descaling and it might tell you vinegar is fine. This example shows how to make the
model prove each answer, and how to turn "did it really quote the manual?" into a
test that passes or fails per question.

## What you'll build

A TypeScript app over the fictional *Brewmaster Corvina S2* espresso-machine manual
(`docs/manual.md`). Claude Haiku 4.5, called with the official Anthropic SDK, answers
six questions and must put every supporting excerpt in `<quote>` tags, copied
exactly. Then an Opik **test suite** states the quality bar in plain English:

- every `<quote>` appears verbatim in the manual,
- the quotes really support the claims,
- the answer addresses the question.

Two questions add their own assertions (descaling must say "every 3 months" and
"no citric acid"; a fast shot must say "grind finer"). An LLM judge checks each
sentence against each answer. Each question runs three times and must pass two, so one
unlucky sample doesn't fail the suite.

The suite runs through the TypeScript SDK itself (`opik.getOrCreateTestSuite` and
`runTests`), so there is no Python in this example. The TypeScript SDK has no
Anthropic wrapper, so the one `llm` span per completion is logged by hand in
`src/tracing.ts`.

## See it in Opik

Open the **anthropic-ts-espresso-manual-qa** project. After one run it holds 19
traces: one `answer_question` trace from the opening demo question, and 18
`evaluation_task` traces (6 questions x 3 runs). Open the `answer_question` trace
and you will see a general span `answer_question` containing an `llm` span
`anthropic.messages.create` with model `claude-haiku-4-5-20251001`, around 2,500
prompt tokens, a couple of hundred completion tokens, and an estimated cost of about
$0.0036. Each evaluation trace has the task span (with the same nested llm span) and
the judge's own `llm_judge` span, so you can read exactly what the judge was asked.

Then open **Test suites** and pick `anthropic-ts-espresso-manual-qa`. The newest run
lists the six questions, each marked passed or failed from 3 runs, and the six
assertions (3 suite-wide, 3 item-level) with their averages. In my run every question
passed 3/3 (100%). When one fails, the judge's reason sits next to the assertion.

## Run it yourself

1. `cp .env.example .env` and set `ANTHROPIC_API_KEY` (a `.env` in a parent folder
   also works).
2. Point at your Opik. The default local install needs nothing; otherwise set
   `OPIK_URL_OVERRIDE` (default `http://localhost:5173/api/`), `OPIK_WORKSPACE`
   (default `default`), and `OPIK_API_KEY` only for authenticated deployments such as
   Opik Cloud.
3. `npm install`
4. `npm run demo` (about 45 seconds, a few cents of Haiku usage).
5. Run the offline tests with `npm test`. For no Opik traffic at all set
   `OPIK_TRACK_DISABLE=true`, which turns `track()` into a pass-through.

## Poke around

- Append "The response contains no `<quote>` tags" to `GLOBAL_ASSERTIONS` in
  `src/suite.ts`, re-run, and watch every question fail with a reason.
- Add a question the manual cannot answer ("Does it make cold brew?") with the
  assertion "The response says the manual does not cover this".
- Delete "character-for-character" from `SYSTEM_PROMPT` in `src/qa.ts` and compare the
  two runs side by side.
- Change `globalExecutionPolicy` to `{ runsPerItem: 1, passThreshold: 1 }` and see how
  much noisier the verdicts get.

## Gotchas we hit

- **Symptom:** the traces show `llm` spans with no cost next to the ones that have it.
  **Cause:** `track()` creates `llm` spans by default, so the `answer_question` wrapper
  counted as a second, token-less llm span. **Fix:**
  `track({ name: "answer_question", type: "general", projectName }, fn)`.
- **Symptom:** an Anthropic call shows nothing about tokens or cost.
  **Cause:** there is no `track_anthropic` equivalent in the TypeScript SDK.
  **Fix:** open the span yourself under `getTrackContext()?.span` with `type: "llm"`,
  `provider: "anthropic"`, the model, and `usage` with `prompt_tokens`,
  `completion_tokens`, `total_tokens` (see `src/tracing.ts`); cost then appears.
- **Symptom:** many "AI SDK Warning: System messages in the prompt..." lines in the
  console during the run. **Cause:** the SDK's judge uses the Vercel AI SDK and passes
  its prompt as a system message. **Fix:** none needed; it is cosmetic and the run
  succeeds.

## How it's put together

- `docs/manual.md`: the fictional manual Claude answers from.
- `src/qa.ts`: the system prompt and the tracked `answerQuestion` function.
- `src/tracing.ts`: the project-pinned Opik client and the hand-logged `llm` span.
- `src/quotes.ts`: extracts `<quote>` excerpts and checks them against the manual.
- `src/questions.ts`, `src/suite.ts`: the six questions and the plain-English assertions.
- `src/index.ts`: demo answer, test-suite creation, `runTests`, summary, flush.
- `src/env.ts`: loads the nearest `.env` walking up folders without overriding the shell.
- `tests/qa.test.ts`: offline vitest tests with a stubbed model client.

---

*built with Opik · inspired by Opik's examples and documentation*
