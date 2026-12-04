import "./env.js";
import OpenAI from "openai";
import { LABELS } from "./labels.js";
import { renderLabel } from "./render.js";
import { MODEL, readLabel } from "./extract.js";
import { checkFields, fieldsCorrect } from "./score.js";

async function main(): Promise<void> {
  const client = new OpenAI();
  console.log(`Reading ${LABELS.length} rendered labels with ${MODEL}...\n`);
  for (const spec of LABELS) {
    const got = await readLabel(client, renderLabel(spec));
    const checks = checkFields(spec, got);
    console.log(`${spec.id}  ${fieldsCorrect(checks)}/5 fields correct${spec.hard ? "  (hard)" : ""}`);
    console.log(`  got: ${JSON.stringify(got)}`);
    for (const [name, ok] of Object.entries(checks)) if (!ok) console.log(`  wrong: ${name}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
