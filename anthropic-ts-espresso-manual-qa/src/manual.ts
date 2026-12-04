import { readFileSync } from "node:fs";

/** The fictional owner's manual the assistant answers from. */
export const MANUAL = readFileSync(new URL("../docs/manual.md", import.meta.url), "utf8");
