import { answerQuestion } from "./qa.js";
import { MANUAL } from "./manual.js";
import { QUESTIONS } from "./questions.js";
import { checkQuotes } from "./quotes.js";

async function main(): Promise<void> {
  for (const question of QUESTIONS) {
    const answer = await answerQuestion(question);
    const checks = checkQuotes(answer, MANUAL);
    const ok = checks.filter((c) => c.found).length;
    console.log(`Q: ${question}\nA: ${answer}\n[quotes found verbatim: ${ok}/${checks.length}]\n`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
