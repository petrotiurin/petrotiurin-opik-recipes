import { config } from "dotenv";
import { fileURLToPath } from "node:url";

// Load the example's .env, then the repo-root one; override=false keeps real env vars winning.
config({
  path: [fileURLToPath(new URL("../.env", import.meta.url)), fileURLToPath(new URL("../../.env", import.meta.url))],
  override: false,
  quiet: true,
});
