import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

/** Load the nearest .env walking up from this folder; already-set variables win. */
let dir = dirname(fileURLToPath(import.meta.url));
while (true) {
  const candidate = join(dir, ".env");
  if (existsSync(candidate)) {
    config({ path: candidate, override: false, quiet: true });
    break;
  }
  const parent = dirname(dir);
  if (parent === dir) break;
  dir = parent;
}

// Opik only lifts base64 media out of trace input into attachments above 256 KB of encoded text;
// a label PNG is a few tens of KB, so lower the threshold or it stays inline as a data URL.
// Read by the SDK when it starts, so this must run before `opik` is constructed.
process.env.OPIK_MIN_BASE64_EMBEDDED_ATTACHMENT_SIZE ??= "1000";
