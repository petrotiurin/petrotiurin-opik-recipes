import "./env.js";
import { LABELS } from "./labels.js";
import { MODEL } from "./extract.js";
import { checkFields, fieldsCorrect } from "./score.js";
import { PROJECT_NAME, labelInput, opik, readLabelTraced } from "./tracing.js";

async function main(): Promise<void> {
  console.log(`Reading ${LABELS.length} rendered labels with ${MODEL}...\n`);
  for (const spec of LABELS) {
    const got = await readLabelTraced(labelInput(spec));
    const checks = checkFields(spec, got);
    console.log(`${spec.id}  ${fieldsCorrect(checks)}/5 fields correct${spec.hard ? "  (hard)" : ""}`);
    console.log(`  got: ${JSON.stringify(got)}`);
    for (const [name, ok] of Object.entries(checks)) if (!ok) console.log(`  wrong: ${name}`);
  }

  // Traces are sent in batches; flush so none are lost when the process exits.
  await opik.flush();
  console.log(`\nTraces are in the Opik project "${PROJECT_NAME}".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
