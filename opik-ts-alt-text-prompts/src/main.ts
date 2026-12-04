import { config } from "dotenv";
import OpenAI from "openai";
import { getTrackContext, Opik, runTests } from "opik";
import { MODEL, writeAltText } from "./altText.js";
import { BRIEFS } from "./data.js";
import { ASSERTIONS, ensurePromptVersions, PROMPT_NAME } from "./prompts.js";

// Load the nearest .env (this folder, then the repo root) without overriding the shell.
config({ path: [".env", "../.env"], override: false, quiet: true });

// Every trace, prompt and suite goes to this project. Pinned in code because a shared Opik
// config may name another default project, and everything would silently land there.
const PROJECT = "opik-ts-alt-text-prompts";
const SUITE_NAME = "alt-text-quality";
const openai = new OpenAI();
const opik = new Opik({ projectName: PROJECT });

async function main(): Promise<void> {
  // 1. Prompt library: the prompt text lives in Opik, not in the codebase.
  await ensurePromptVersions(opik, PROJECT);

  // 2. One call with the latest version, to see a normal trace.
  const sample = BRIEFS[0]!;
  const first = await writeAltText(sample.description, { openai, opik, projectName: PROJECT });
  console.log(`Description: ${sample.description}`);
  console.log(`Alt text (${first.promptVersion}, ${first.altText.length} chars): ${first.altText}\n`);

  // 3. Test suite: suite-wide assertions plus per-item ones. Judge flakiness is absorbed by the
  // execution policy: each item runs 3 times and passes if at least 2 runs pass.
  const suite = await opik.getOrCreateTestSuite({
    name: SUITE_NAME,
    projectName: PROJECT,
    globalAssertions: ASSERTIONS,
    globalExecutionPolicy: { runsPerItem: 3, passThreshold: 2 },
  });
  // insert dedupes identical items, so re-running does not grow the suite.
  await suite.insert(
    BRIEFS.map((b) => ({
      data: { brief: b.id, description: b.description },
      assertions: b.mustMention ? [b.mustMention] : undefined,
    })),
  );

  // 4. Same suite, once per prompt version. Each run becomes an experiment linked to the
  // exact prompt version it tested, so the pass rates can be compared in the UI.
  const results: Record<string, { passRate: number | undefined; passed: number; total: number; url?: string }> = {};
  for (const version of ["v1", "v2"]) {
    const prompt = await opik.getPrompt({ name: PROMPT_NAME, version, projectName: PROJECT });
    if (!prompt) throw new Error(`Missing ${PROMPT_NAME} ${version}`);
    const result = await runTests({
      testSuite: suite,
      task: async (item) => {
        const description = String(item.description);
        // Inside a suite run, getTrackContext() is the run's llm_task span: nesting under it keeps
        // the completion, the prompt reference and the judge's spans in one trace per run.
        const parent = getTrackContext()?.span;
        const { altText } = await writeAltText(description, { openai, opik, projectName: PROJECT, parent }, version);
        return { input: { description }, output: altText };
      },
      experimentName: `${PROMPT_NAME}-${version}`,
      experimentConfig: { prompt_version: version, prompt_commit: prompt.commit, model: MODEL },
      prompts: [prompt],
      // Judge model; no reasoning_effort override, which the judge call rejects.
      model: "gpt-4o-mini",
      taskThreads: 5,
    });
    results[version] = {
      passRate: result.passRate,
      passed: result.itemsPassed,
      total: result.itemsTotal,
      url: result.experimentUrl,
    };
  }

  console.log("=== Prompt version comparison ===");
  for (const [version, r] of Object.entries(results)) {
    console.log(`${PROMPT_NAME} ${version}: ${((r.passRate ?? 0) * 100).toFixed(0)}% pass rate (${r.passed}/${r.total} items)`);
  }
  if (results.v2?.url) console.log(`\nView the runs: ${results.v2.url}`);
}

try {
  await main();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  // Traces and experiment items are sent in the background; a short script exits first
  // unless you flush, and the project stays empty.
  await opik.flush();
}
