import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

import { createOpenAiClient } from "./openai-client.js";
import { recapMatch } from "./pipeline.js";
import { PROJECT_NAME, createOpik, startTrace } from "./tracing.js";
import type { Match } from "./types.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// Example .env first, then the repo-root .env; already-set variables win.
dotenv.config({ path: path.join(here, "../.env"), quiet: true });
dotenv.config({ path: path.join(here, "../../.env"), quiet: true });
// Use the public OpenAI API even if a local proxy is configured.
delete process.env.OPENAI_BASE_URL;

async function main() {
  const matches = JSON.parse(
    await readFile(path.join(here, "../data/matches.json"), "utf8"),
  ) as Match[];
  const llm = createOpenAiClient();
  const opik = createOpik();

  for (const match of matches) {
    const { recap, guardrail, tone } = await recapMatch(llm, match, startTrace(opik, match));
    console.log(`\n== ${match.home.name} ${match.home.score}-${match.away.score} ${match.away.name}`);
    console.log(recap);
    console.log(
      `guardrail: ${guardrail.passed ? "pass" : "FAIL"} (${guardrail.wordCount}/${match.maxWords} words)` +
        (guardrail.violations.length ? ` - ${guardrail.violations.join("; ")}` : ""),
    );
    console.log(`tone: ${tone.tone} (${tone.score}) - ${tone.reason}`);
  }

  // The SDK sends batches in the background; a short-lived script must await flush()
  // or the process exits first and nothing reaches Opik.
  await opik.flush();
  console.log(`\nDone. Open the "${PROJECT_NAME}" project in Opik.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
