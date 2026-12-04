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
