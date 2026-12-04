import { buildChain, storeRetriever } from "./chain.js";
import { demoQuestions } from "./questions.js";
import { loadRulebooks, splitRulebooks } from "./loader.js";
import { buildStore } from "./store.js";
import { Tracing } from "./tracing.js";

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const questions =
    command === "demo" ? demoQuestions.map((q) => q.question) : command === "ask" && rest.length ? [rest.join(" ")] : null;
  if (!questions) {
    console.error('Usage: npm run demo | npm run ask -- "your question"');
    process.exit(2);
  }

  const chunks = await splitRulebooks(loadRulebooks());
  console.log(`Indexed ${chunks.length} chunks from the rulebooks.`);
  const chain = buildChain(storeRetriever(await buildStore(chunks))).withConfig({ runName: "ask_boardgame_rules" });
  const tracing = new Tracing();

  for (const q of questions) {
    console.log(`\nQ: ${q}`);
    console.log(`A: ${await chain.invoke(q, { callbacks: tracing.callbacks })}`);
  }
  // flush delivers the queued traces before the process exits.
  await tracing.flush();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
