import { mkdirSync, writeFileSync } from "node:fs";
import { LABELS } from "./labels.js";
import { renderLabel } from "./render.js";

// Handy for eyeballing the labels: writes labels/<id>.png (git-ignored).
mkdirSync("labels", { recursive: true });
for (const spec of LABELS) {
  writeFileSync(`labels/${spec.id}.png`, renderLabel(spec));
  console.log(`labels/${spec.id}.png`);
}
