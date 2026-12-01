/**
 * 1:1 line-run comparison (overlay OFF) + optional CSS overrides.
 * Usage: npm run dev → node scripts/qa-runs.mjs [lh] [...]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_W = 340;
const SCAN_W = 576;

const scan = await sharp(path.join(root, "scans/lowes-lubbock-live/scan.png"))
  .resize(APP_W)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

function runs(raw, ch) {
  const { width: w, height: h } = raw.info;
  const out = [];
  let cur = null;
  for (let y = 0; y < h; y++) {
    let mass = 0;
    let x0 = w;
    let x1 = 0;
    for (let x = 0; x < w; x++) {
      const i = (w * y + x) * ch;
      const g = (raw.data[i] + raw.data[i + 1] + raw.data[i + 2]) / 3;
      if (g < 190) {
        mass += 190 - g;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
    }
    if (mass > 120) {
      if (!cur) cur = { y0: y, y1: y, x0: w, x1: 0 };
      cur.y1 = y;
      cur.x0 = Math.min(cur.x0, x0);
      cur.x1 = Math.max(cur.x1, x1);
    } else if (cur) {
      out.push(cur);
      cur = null;
    }
  }
  if (cur) out.push(cur);
  return out;
}

const S = runs(scan, scan.info.channels);
console.log("SCAN (340w) lines:", S.length);
S.forEach((r, i) =>
  console.log(
    `  ${String(i).padStart(2)} y${String(r.y0).padStart(4)}-${String(r.y1).padStart(4)} h${String(r.y1 - r.y0 + 1).padStart(3)} x${String(r.x0).padStart(3)}..${String(r.x1).padStart(3)}`,
  ),
);

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1400, height: 3600 },
  deviceScaleFactor: 1,
});
await page.goto(process.env.RECEIPT_MAKER_DEV_URL || "http://localhost:5173/");
await page.getByRole("button", { name: "Lowe's", exact: true }).click();
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(600);

// overlay OFF via the state, not the checkbox: hide the img node
await page.evaluate(() => {
  const img = document.querySelector(".reference-overlay");
  if (img) img.style.display = "none";
});

const arg = process.argv[2];
if (arg) {
  await page.evaluate((lh) => {
    const el = document.querySelector(
      "#receipt-paper .receipt.lw-receipt--lubbock-live",
    );
    el.style.lineHeight = String(lh);
  }, Number(arg));
  await page.waitForTimeout(80);
}

const paperH = await page.evaluate(() => {
  const el = document.querySelector(
    "#receipt-paper .receipt.lw-receipt--lubbock-live",
  );
  return Math.round(el.getBoundingClientRect().height);
});
const shot = await page.locator("#receipt-paper").screenshot({ scale: "css" });
const { PNG } = await import("pngjs");
const png = PNG.sync.read(await sharp(shot).png().toBuffer());
const R = runs({ data: png.data, info: { width: png.width, height: png.height } }, 4);
console.log(`\nRENDER (340w) lines: ${R.length}  paperH ${paperH}`);
R.forEach((r, i) =>
  console.log(
    `  ${String(i).padStart(2)} y${String(r.y0).padStart(4)}-${String(r.y1).padStart(4)} h${String(r.y1 - r.y0 + 1).padStart(3)} x${String(r.x0).padStart(3)}..${String(r.x1).padStart(3)}`,
  ),
);
await browser.close();
