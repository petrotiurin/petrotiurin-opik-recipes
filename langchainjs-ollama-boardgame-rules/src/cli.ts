import { buildChain, storeRetriever } from "./chain.js";
import { demoQuestions, diagnose, type DemoQuestion } from "./questions.js";
import { loadRulebooks, splitRulebooks } from "./loader.js";
import { buildStore } from "./store.js";
import { Tracing } from "./tracing.js";

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const questions: DemoQuestion[] | null =
    command === "demo" ? demoQuestions : command === "ask" && rest.length ? [{ question: rest.join(" "), expected: null }] : null;
  if (!questions) {
    console.error('Usage: npm run demo | npm run ask -- "your question"');
    process.exit(2);
  }

  const chunks = await splitRulebooks(loadRulebooks());
  console.log(`Indexed ${chunks.length} chunks from the rulebooks.`);
  const chain = buildChain(storeRetriever(await buildStore(chunks)));
  const tracing = new Tracing();

  for (const { question, expected } of questions) {
    // The callback handler turns this invoke into one trace; metadata is attached to it for filtering in Opik.
    const { answer, sources } = await chain.invoke(question, {
      callbacks: tracing.callbacks,
      metadata: { expected_chunk: expected },
    });
    const verdict = command === "demo" ? diagnose(expected, sources, answer) : "";
    console.log(`\nQ: ${question}\nA: ${answer}\n   sources: ${sources.join(" | ")}${verdict ? `\n   verdict: ${verdict}` : ""}`);
  }
  // flush delivers the queued traces before the process exits.
  await tracing.flush();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
