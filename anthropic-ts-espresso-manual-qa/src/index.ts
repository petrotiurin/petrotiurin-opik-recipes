import { runTests } from "opik";
import { answerQuestion, MODEL } from "./qa.js";
import { MANUAL } from "./manual.js";
import { QUESTIONS } from "./questions.js";
import { checkQuotes } from "./quotes.js";
import { PROJECT_NAME, opik } from "./tracing.js";
import { GLOBAL_ASSERTIONS, buildItems } from "./suite.js";

async function main(): Promise<void> {
  // 1. One answer with a local verbatim check, so you can see what the judge will assess.
  const question = QUESTIONS[0]!;
  const answer = await answerQuestion(question);
  const checks = checkQuotes(answer, MANUAL);
  console.log(`Q: ${question}\nA: ${answer}`);
  console.log(`[quotes found verbatim: ${checks.filter((c) => c.found).length}/${checks.length}]\n`);

  // 2. A test suite is a dataset plus plain-English assertions. Each item runs 3 times and
  // must pass 2, because both the model and the judge are non-deterministic.
  const suite = await opik.getOrCreateTestSuite({
    name: PROJECT_NAME,
    projectName: PROJECT_NAME,
    globalAssertions: GLOBAL_ASSERTIONS,
    globalExecutionPolicy: { runsPerItem: 3, passThreshold: 2 },
  });
  // Re-running does not duplicate items: identical items are deduplicated by content.
  await suite.insert(buildItems());

  // 3. runTests calls the task for every item, then an LLM judge scores every assertion.
  // It creates one experiment (the "run" in the Test suites tab), and each task call
  // is a trace in the project, linked to its suite item.
  const result = await runTests({
    testSuite: suite,
    task: async (item) => ({
      input: item,
      output: await answerQuestion(String(item.question)),
    }),
    model: MODEL,
    taskThreads: 3,
  });

  console.log(`Pass rate: ${((result.passRate ?? 0) * 100).toFixed(0)}% (${result.itemsPassed}/${result.itemsTotal} items passed)`);
  for (const item of result.itemResults.values()) {
    const first = item.testResults[0];
    const q = (first?.testCase.taskOutput.input as { question: string }).question;
    console.log(`  [${item.passed ? "PASS" : "FAIL"}] ${q} (${item.runsPassed}/${item.runsTotal} runs)`);
    if (!item.passed) {
      for (const run of item.testResults)
        for (const s of run.scoreResults)
          if (s.scoringFailed || s.value !== 1) console.log(`      failed: ${s.name}: ${s.reason}`);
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
