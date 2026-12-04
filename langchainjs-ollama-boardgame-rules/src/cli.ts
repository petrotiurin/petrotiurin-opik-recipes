import { buildChain, storeRetriever } from "./chain.js";
import { demoQuestions } from "./questions.js";
import { loadRulebooks, splitRulebooks } from "./loader.js";
import { buildStore } from "./store.js";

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
  const chain = buildChain(storeRetriever(await buildStore(chunks)));

  for (const q of questions) {
    console.log(`\nQ: ${q}`);
    console.log(`A: ${await chain.invoke(q)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
