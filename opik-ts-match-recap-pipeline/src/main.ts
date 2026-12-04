import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

import { createOpenAiClient } from "./openai-client.js";
import { recapMatch } from "./pipeline.js";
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

  for (const match of matches) {
    const { recap, guardrail, tone } = await recapMatch(llm, match);
    console.log(`\n== ${match.home.name} ${match.home.score}-${match.away.score} ${match.away.name}`);
    console.log(recap);
    console.log(
      `guardrail: ${guardrail.passed ? "pass" : "FAIL"} (${guardrail.wordCount}/${match.maxWords} words)` +
        (guardrail.violations.length ? ` - ${guardrail.violations.join("; ")}` : ""),
    );
    console.log(`tone: ${tone.tone} (${tone.score}) - ${tone.reason}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
