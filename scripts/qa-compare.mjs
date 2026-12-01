/**
 * Stacked scan-vs-render crops per band at 2x, with the scan tinted red and
 * the render tinted cyan so any offset is obvious.
 * Usage: npm run dev → node scripts/qa-compare.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_W = 340;
const OUT = path.join(root, "scans/_measure/cmp");
fs.mkdirSync(OUT, { recursive: true });

const bands = [
  ["header", 0, 300],
  ["store", 290, 350],
  ["sale", 350, 400],
  ["items", 395, 480],
  ["totals", 470, 580],
  ["purch", 570, 660],
  ["barcode", 650, 720],
  ["return", 715, 830],
  ["feedback", 825, 1010],
  ["foot", 1005, 1144],
];

const scanPng = await sharp(path.join(root, "scans/lowes-lubbock-live/scan.png"))
  .resize(APP_W)
  .png()
  .toBuffer();

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1400, height: 3400 },
  deviceScaleFactor: 2,
});
await page.goto(process.env.RECEIPT_MAKER_DEV_URL || "http://localhost:5173/");
await page.getByRole("button", { name: "Lowe's", exact: true }).click();
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(700);
await page.evaluate(() => {
  const img = document.querySelector(".reference-overlay");
  if (img) img.style.display = "none";
});
await page.waitForTimeout(100);
const shot = await page.locator("#receipt-paper").screenshot({ scale: "css" });
await browser.close();

const renPng = await sharp(shot).flatten({ background: "#fffdf6" }).resize(APP_W).png().toBuffer();

const Z = 2;
for (const [name, y0, y1] of bands) {
  const h = y1 - y0;
  const a = await sharp(scanPng)
    .extract({ left: 0, top: y0, width: APP_W, height: h })
    .resize({ width: APP_W * Z, kernel: "lanczos3" })
    .png()
    .toBuffer();
  const b = await sharp(renPng)
    .extract({ left: 0, top: y0, width: APP_W, height: h })
    .resize({ width: APP_W * Z, kernel: "lanczos3" })
    .png()
    .toBuffer();
  const H = h * Z;
  await sharp({ create: { width: APP_W * Z, height: H * 2 + 10, channels: 3, background: "#e11" } })
    .composite([
      { input: a, left: 0, top: 0 },
      { input: b, left: 0, top: H + 10 },
    ])
    .png()
    .toFile(path.join(OUT, `${name}.png`));
}
console.log("crops →", OUT);
