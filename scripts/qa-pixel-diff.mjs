/**
 * Screenshot React preview vs scan; write ink diff % + magenta heatmap.
 * Usage: npm run dev  →  node scripts/qa-pixel-diff.mjs [lowes-lubbock-live]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const preset = process.argv[2] || "lowes-lubbock-live";
const APP_W = 340;

const PRESETS = {
  "lowes-lubbock-live": {
    scan: "scans/lowes-lubbock-live/scan.png",
    tab: "Lowe's",
    outJson: "scans/_measure/qa-diff-lowes-lubbock-live.json",
    outPng: "scans/_measure/qa-diff-lowes-lubbock-live.png",
  },
};

const cfg = PRESETS[preset];
if (!cfg) {
  console.error("Unknown preset:", preset);
  process.exit(1);
}

const scanRaw = await sharp(path.join(root, cfg.scan))
  .resize(APP_W)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1280, height: 2400 },
  deviceScaleFactor: 1,
});
const devBase =
  process.env.RECEIPT_MAKER_DEV_URL || "http://localhost:5173/";
await page.goto(devBase);
await page.getByRole("button", { name: cfg.tab, exact: true }).click();
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(600);

const paper = page.locator("#receipt-paper");
const box = await paper.boundingBox();
if (!box) throw new Error("No #receipt-paper");

const shot = await page.screenshot({
  clip: {
    x: box.x,
    y: box.y,
    width: Math.min(APP_W, box.width),
    height: Math.min(2200, box.height),
  },
});
await browser.close();

const ren = PNG.sync.read(await sharp(shot).png().toBuffer());
const h = Math.min(scanRaw.info.height, ren.height);
const w = Math.min(APP_W, ren.width);

let inkDiff = 0;
let inkN = 0;
let mismatch = 0;
let total = 0;
const heat = Buffer.alloc(w * h * 4);

for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const si = (scanRaw.info.width * y + x) * scanRaw.info.channels;
    const ri = (ren.width * y + x) << 2;
    const sg =
      (scanRaw.data[si] + scanRaw.data[si + 1] + scanRaw.data[si + 2]) / 3;
    const rg = (ren.data[ri] + ren.data[ri + 1] + ren.data[ri + 2]) / 3;
    total++;
    const hi = (w * y + x) << 2;
    if (sg > 248 && rg > 248) {
      heat[hi + 3] = 0;
      continue;
    }
    inkN++;
    const d = Math.abs(sg - rg);
    inkDiff += d;
    if (d > 28) {
      mismatch++;
      heat[hi] = 255;
      heat[hi + 1] = 0;
      heat[hi + 2] = 255;
      heat[hi + 3] = 255;
    } else {
      heat[hi + 3] = 40;
    }
  }
}

const meanInk = inkN ? inkDiff / inkN : 0;
const mismatchPct = inkN ? (mismatch / inkN) * 100 : 0;

const outDir = path.join(root, "scans/_measure");
fs.mkdirSync(outDir, { recursive: true });

const report = {
  preset,
  width: w,
  height: h,
  meanInkDelta: Math.round(meanInk * 100) / 100,
  mismatchPctInk: Math.round(mismatchPct * 100) / 100,
  at: new Date().toISOString(),
};
fs.writeFileSync(path.join(root, cfg.outJson), JSON.stringify(report, null, 2));
await sharp(Buffer.from(heat), {
  raw: { width: w, height: h, channels: 4 },
})
  .png()
  .toFile(path.join(root, cfg.outPng));

console.log(JSON.stringify(report, null, 2));
console.log("Heatmap:", cfg.outPng);