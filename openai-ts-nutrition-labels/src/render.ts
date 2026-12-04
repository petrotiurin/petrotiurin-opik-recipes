import { createCanvas, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { LabelSpec } from "./labels.js";

const FONT = 'Helvetica, Arial, "DejaVu Sans", sans-serif';

/** Small deterministic PRNG so the smudge looks identical on every run. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function text(ctx: SKRSContext2D, s: string, x: number, y: number, size: number, bold = false, align: CanvasTextAlign = "left"): void {
  ctx.font = `${bold ? "bold " : ""}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

function rule(ctx: SKRSContext2D, x: number, y: number, w: number, thick: number): void {
  ctx.fillRect(x, y, w, thick);
}

const g = (n: number): string => `${n}g`;

/** Classic vertical panel: big calories, ruled rows, allergen line underneath. */
function drawUsVertical(s: LabelSpec): Canvas {
  const W = 420;
  const H = 600;
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#111";
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  text(ctx, "Nutrition Facts", 28, 62, 40, true);
  rule(ctx, 28, 74, W - 56, 3);
  text(ctx, s.product, 28, 100, 16);
  text(ctx, "Serving size", 28, 134, 22, true);
  text(ctx, s.servingPrinted, W - 28, 134, 22, true, "right");
  rule(ctx, 28, 148, W - 56, 10);
  text(ctx, "Amount per serving", 28, 176, 14, true);
  text(ctx, "Calories", 28, 222, 38, true);
  text(ctx, String(s.calories), W - 28, 222, 52, true, "right");
  rule(ctx, 28, 238, W - 56, 6);
  const rows: [string, string, boolean][] = [
    ["Total Fat", g(s.fatG), true],
    ["Sodium", `${s.sodiumMg}mg`, true],
    ["Total Carbohydrate", g(s.carbsG), true],
    ["Total Sugars", g(s.sugarG), false],
  ];
  if (s.addedSugarG !== undefined) rows.push([`Includes Added Sugars`, g(s.addedSugarG), false]);
  rows.push(["Protein", g(s.proteinG), true]);
  let y = 270;
  for (const [label, value, bold] of rows) {
    const indent = label.startsWith("Total Sugars") ? 22 : label.startsWith("Includes") ? 44 : 0;
    text(ctx, label, 28 + indent, y, 20, bold);
    text(ctx, value, W - 28, y, 20, bold, "right");
    rule(ctx, 28, y + 12, W - 56, 1.5);
    y += 40;
  }
  rule(ctx, 28, y - 8, W - 56, 8);
  text(ctx, "Not a significant source of vitamin D,", 28, y + 22, 13);
  text(ctx, "calcium, iron or potassium.", 28, y + 40, 13);
  ctx.fillStyle = "#111";
  ctx.fillRect(28, y + 62, W - 56, 2);
  text(ctx, s.allergenPrinted, 28, y + 94, 16, true);
  return c;
}

/** European table: per-100 g and per-serving columns, allergens in a sentence. */
function drawEuTable(s: LabelSpec): Canvas {
  const W = 580;
  const H = 440;
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f6f3e8";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#1b3a2a";
  ctx.fillRect(0, 0, W, 54);
  ctx.fillStyle = "#fff";
  text(ctx, `${s.product} - Nutrition information`, 20, 36, 22, true);
  ctx.fillStyle = "#1b3a2a";
  const per100 = s.per100!;
  const cols = [0, 410, 550];
  const k = per100.calories / s.calories;
  text(ctx, "Typical values", 20, 90, 16, true);
  text(ctx, "per 100 g", cols[1]!, 90, 16, true, "right");
  text(ctx, `per serving`, cols[2]!, 90, 16, true, "right");
  text(ctx, `Serving: ${s.servingPrinted}`, 20, 116, 15);
  const rows: [string, string, string][] = [
    ["Energy (kcal)", String(per100.calories), String(s.calories)],
    ["Fat", g(+(s.fatG * k).toFixed(1)), g(s.fatG)],
    ["Carbohydrate", g(+(s.carbsG * k).toFixed(1)), g(s.carbsG)],
    ["  of which sugars", g(per100.sugarG), g(s.sugarG)],
    ["Protein", g(per100.proteinG), g(s.proteinG)],
    ["Salt", "-", `${(s.sodiumMg * 2.5 / 1000).toFixed(2)}g`],
  ];
  let y = 150;
  for (const [label, a, b] of rows) {
    ctx.fillRect(20, y - 24, W - 40, 1.5);
    text(ctx, label, 24, y, 19);
    text(ctx, a, cols[1]!, y, 19, false, "right");
    text(ctx, b, cols[2]!, y, 19, true, "right");
    y += 38;
  }
  ctx.fillRect(20, y - 24, W - 40, 1.5);
  text(ctx, s.allergenPrinted, 24, y + 26, 17, true);
  text(ctx, "Store in a cool, dry place.", 24, y + 54, 14);
  return c;
}

/** Landscape strip: the figures sit in one row of boxes. */
function drawStrip(s: LabelSpec): Canvas {
  const W = 720;
  const H = 260;
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fdf0d5";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#3d2c1e";
  text(ctx, `${s.product.toUpperCase()}  |  Per serving: ${s.servingPrinted}`, 24, 46, 24, true);
  const boxes: [string, string][] = [
    ["CALORIES", String(s.calories)],
    ["FAT", g(s.fatG)],
    ["CARBS", g(s.carbsG)],
    ["SUGARS", g(s.sugarG)],
    ["PROTEIN", g(s.proteinG)],
  ];
  const bw = 124;
  boxes.forEach(([label, value], i) => {
    const x = 24 + i * (bw + 12);
    ctx.fillStyle = "#3d2c1e";
    ctx.fillRect(x, 74, bw, 92);
    ctx.fillStyle = "#fdf0d5";
    text(ctx, label, x + bw / 2, 100, 14, true, "center");
    text(ctx, value, x + bw / 2, 148, 40, true, "center");
  });
  ctx.fillStyle = "#3d2c1e";
  text(ctx, s.allergenPrinted, 24, 214, 20, true);
  return c;
}

/** Ink thumb-print: blurred dark blobs over the calories line and the sugars row. */
function smudge(c: Canvas, seed: number): void {
  const ctx = c.getContext("2d");
  const rand = rng(seed);
  ctx.filter = "blur(5px)";
  for (const [cx, cy, rx, ry] of [
    [345, 212, 70, 34],
    [330, 372, 60, 24],
    [200, 352, 150, 18],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(30, 30, 40, ${0.4 + rand() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(cx + (rand() - 0.5) * 30, cy + (rand() - 0.5) * 14, rx * (0.6 + rand() * 0.4), ry * (0.7 + rand() * 0.3), (rand() - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.filter = "none";
}

/** Render a label to PNG bytes. Same spec, same pixels, every run. */
export function renderLabel(spec: LabelSpec): Buffer {
  let base = spec.layout === "us-vertical" ? drawUsVertical(spec) : spec.layout === "eu-table" ? drawEuTable(spec) : drawStrip(spec);
  if (spec.effects?.smudge) smudge(base, 7);
  const rot = spec.effects?.rotateDeg;
  if (rot || spec.effects?.dim) {
    // Place the label on a darker "table" and rotate it, as if photographed.
    const pad = rot ? Math.round(Math.max(base.width, base.height) * 0.3) : 30;
    const out = createCanvas(base.width + pad * 2, base.height + pad * 2);
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#6b6f74";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(((rot ?? 0) * Math.PI) / 180);
    ctx.filter = "blur(1.2px)";
    ctx.drawImage(base, -base.width / 2, -base.height / 2);
    ctx.filter = "none";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (spec.effects?.dim) {
      ctx.fillStyle = "rgba(20, 20, 30, 0.38)";
      ctx.fillRect(0, 0, out.width, out.height);
    }
    base = out;
  }
  return base.toBuffer("image/png");
}
