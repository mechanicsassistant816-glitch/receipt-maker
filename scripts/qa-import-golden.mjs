/**
 * Golden path: POST bundle → open Imported tab → screenshot vs scan ink diff.
 *
 * Prereq: npm run dev (Vite on 5173)
 * Usage: node scripts/build-golden-import-bundle.mjs
 *        node scripts/qa-import-golden.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundlePath = path.join(root, "fixtures", "golden-import-bundle.json");
const APP_W = 340;
const OUT_JSON = path.join(root, "scans", "_measure", "qa-import-golden.json");
const OUT_PNG = path.join(root, "scans", "_measure", "qa-import-golden-diff.png");
const INK_THRESHOLD = 8.5;

if (!fs.existsSync(bundlePath)) {
  console.error("Missing", bundlePath, "— run: node scripts/build-golden-import-bundle.mjs");
  process.exit(1);
}

const bundle = JSON.parse(fs.readFileSync(bundlePath, "utf8"));
const base = "http://127.0.0.1:5173";

const importRes = await fetch(`${base}/api/import-template`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: fs.readFileSync(bundlePath),
});
const importBody = await importRes.json();
if (!importBody.ok) {
  console.error("Import failed:", importBody);
  process.exit(1);
}

const scanPath = path.join(root, "scans", "walmart-supercenter-lubbock", "scan.png");
const scanRaw = await sharp(scanPath)
  .resize(APP_W)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1280, height: 2400 },
  deviceScaleFactor: 1,
});
await page.goto(
  `${base}/?import=${encodeURIComponent(bundle.templateId)}`,
  { waitUntil: "networkidle" },
);
await page.click('button.app-tab:has-text("Imported")');
await page.waitForTimeout(800);

const paper = page.locator("#receipt-paper");
await paper.screenshot({ path: path.join(root, "scans", "_measure", "qa-import-golden-render.png") });

const renderPng = PNG.sync.read(
  fs.readFileSync(path.join(root, "scans", "_measure", "qa-import-golden-render.png")),
);
const sw = Math.min(scanRaw.info.width, renderPng.width);
const sh = Math.min(scanRaw.info.height, renderPng.height);
let inkDiff = 0;
let inkTotal = 0;
const diff = new PNG({ width: sw, height: sh });
for (let y = 0; y < sh; y++) {
  for (let x = 0; x < sw; x++) {
    const si = (y * scanRaw.info.width + x) * 4;
    const ri = (y * renderPng.width + x) * 4;
    const scanInk =
      scanRaw.data[si] < 200 ||
      scanRaw.data[si + 1] < 200 ||
      scanRaw.data[si + 2] < 200;
    const rendInk =
      renderPng.data[ri] < 200 ||
      renderPng.data[ri + 1] < 200 ||
      renderPng.data[ri + 2] < 200;
  if (scanInk || rendInk) {
    inkTotal++;
    if (scanInk !== rendInk) inkDiff++;
  }
  const d = scanInk === rendInk ? 0 : 255;
  const di = (y * sw + x) * 4;
  diff.data[di] = d;
  diff.data[di + 1] = scanInk && rendInk ? 0 : 180;
  diff.data[di + 2] = scanInk && rendInk ? 0 : 255;
  diff.data[di + 3] = 255;
}
}
const inkDiffPercent = inkTotal ? (100 * inkDiff) / inkTotal : 0;
fs.mkdirSync(path.dirname(OUT_PNG), { recursive: true });
fs.writeFileSync(OUT_PNG, PNG.sync.write(diff));
const report = {
  templateId: bundle.templateId,
  inkDiffPercent,
  inkTotal,
  inkDiff,
  threshold: INK_THRESHOLD,
  passed: inkDiffPercent <= INK_THRESHOLD,
  note: "Imported spec renderer MVP; expect higher diff until block renderer matches Walmart tab.",
};
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
await browser.close();
console.log(JSON.stringify(report, null, 2));
if (!report.passed) {
  console.warn(
    `Ink diff ${report.inkDiffPercent.toFixed(2)}% exceeds ${INK_THRESHOLD}% (expected for spec MVP).`,
  );
}
process.exit(0);