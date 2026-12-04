import "./env.js";
import OpenAI from "openai";
import { runTests } from "opik";
import { LABELS } from "./labels.js";
import { MODEL } from "./extract.js";
import { checkFields, fieldsCorrect } from "./score.js";
import { PROJECT_NAME, createLabelReader, labelInput, opik } from "./tracing.js";
import { GLOBAL_ASSERTIONS, SUITE_ITEMS } from "./suite.js";

async function main(): Promise<void> {
  const readLabelTraced = createLabelReader(new OpenAI());

  // 1. One pass over every label with a local, exact field check, so you can see the answers
  // the judge is about to grade. Each call is a trace with the label PNG attached.
  console.log(`Reading ${LABELS.length} rendered labels with ${MODEL}...\n`);
  for (const spec of LABELS) {
    const got = await readLabelTraced(labelInput(spec));
    const checks = checkFields(spec, got);
    console.log(`${spec.id}  ${fieldsCorrect(checks)}/5 fields correct${spec.hard ? "  (hard)" : ""}`);
    console.log(`  got: ${JSON.stringify(got)}`);
    for (const [name, ok] of Object.entries(checks)) if (!ok) console.log(`  wrong: ${name}`);
  }

  // 2. A test suite is a dataset plus plain-English assertions. Each item runs 3 times and must
  // pass 2, because both the vision model and the LLM judge are non-deterministic.
  const suite = await opik.getOrCreateTestSuite({
    name: PROJECT_NAME,
    projectName: PROJECT_NAME,
    globalAssertions: GLOBAL_ASSERTIONS,
    globalExecutionPolicy: { runsPerItem: 3, passThreshold: 2 },
  });
  // Re-running does not duplicate items: identical items are deduplicated by content.
  await suite.insert(SUITE_ITEMS);

  // 3. runTests calls the task for every item and lets an LLM judge score every assertion. It
  // creates one experiment (the run in the Test suites tab); each task call is a trace in the
  // project with its label attached, linked to its suite item.
  const specById = new Map(LABELS.map((l) => [l.id, l]));
  console.log("\nRunning the test suite (6 labels x 3 runs, graded by an LLM judge)...");
  const result = await runTests({
    testSuite: suite,
    experimentName: "nutrition-labels-gpt-4o-mini",
    task: async (item) => {
      const spec = specById.get(String(item.labelId))!;
      return { input: item, output: await readLabelTraced(labelInput(spec)) };
    },
    model: MODEL,
    taskThreads: 3,
  });

  console.log(`\nPass rate: ${((result.passRate ?? 0) * 100).toFixed(0)}% (${result.itemsPassed}/${result.itemsTotal} labels passed)`);
  for (const item of result.itemResults.values()) {
    const first = item.testResults[0];
    const id = (first?.testCase.taskOutput.input as { labelId: string }).labelId;
    console.log(`  [${item.passed ? "PASS" : "FAIL"}] ${id} (${item.runsPassed}/${item.runsTotal} runs passed)`);
    if (!item.passed) {
      const reasons = new Set<string>();
      for (const run of item.testResults)
        for (const s of run.scoreResults) if (s.scoringFailed || s.value !== 1) reasons.add(`${s.name}: ${s.reason}`);
      for (const r of reasons) console.log(`      failed: ${r}`);
    }
  }
  if (result.experimentUrl) console.log(`\nView the run: ${result.experimentUrl}`);

  // Traces are sent in batches; flush so none are lost when the process exits.
  await opik.flush();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
