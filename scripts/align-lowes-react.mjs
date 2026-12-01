/**
 * Align React Lowe's Lubbock preview @340px — bake into scanCalibrate + CSS.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_W = 340;
const scanPng = PNG.sync.read(
  await sharp(path.join(root, "scans/lowes-lubbock-live/scan.png"))
    .resize(APP_W)
    .png()
    .toBuffer(),
);

function diff(scanPng, renderBuf, height) {
  const ren = PNG.sync.read(renderBuf);
  const h = Math.min(height, scanPng.height, ren.height);
  let sum = 0,
    n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < APP_W; x++) {
      const si = (scanPng.width * y + x) << 2;
      const ri = (ren.width * y + x) << 2;
      const sg =
        (scanPng.data[si] + scanPng.data[si + 1] + scanPng.data[si + 2]) / 3;
      const rg =
        (ren.data[ri] + ren.data[ri + 1] + ren.data[ri + 2]) / 3;
      if (sg > 248) continue;
      sum += Math.abs(sg - rg);
      n++;
    }
  }
  return n ? sum / n : 999;
}

const SCAN_TO_APP = APP_W / 576;

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1280, height: 2200 },
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(120_000);
await page.goto("http://localhost:5173/");
await page.getByRole("button", { name: "Lowe's", exact: true }).click();
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(500);

let best = { score: Infinity };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const r = (a, b) => a + Math.random() * (b - a);

for (let i = 0; i < 500; i++) {
  const fontSize = r(12.2, 13.4);
  const padTop = r(3.5, 6.5);
  const padX = r(6.5, 9.5);
  const lh = r(1.06, 1.12);
  const trackPx = r(-0.05, 0.35);
  const headerMb = pick([2, 3, 4, 5, 6, 7, 8]);
  const salesMt = pick([2, 3, 4, 5, 6]);
  const qrSize = pick([82, 84, 86, 88, 90, 92]);
  const logoMaxH = pick([38, 40, 41, 42, 43, 44, 45]);
  await page.evaluate(
    ({ fontSize, padTop, padX, lh, trackPx, headerMb, salesMt, qrSize, logoMaxH }) => {
      const el = document.querySelector(".receipt.lw-receipt");
      if (!el) return;
      el.style.fontSize = `${fontSize}px`;
      el.style.paddingTop = `${padTop}px`;
      el.style.paddingLeft = `${padX}px`;
      el.style.paddingRight = `${padX}px`;
      el.style.lineHeight = `${lh}`;
      el.style.transform = "";
      el.style.setProperty("--receipt-tracking", `${trackPx}px`);
      const lock = el.querySelector(".lw-header-lockup");
      if (lock) lock.style.marginBottom = `${headerMb}px`;
      const sale = el.querySelector(".lw-salesline");
      if (sale) sale.style.marginTop = `${salesMt}px`;
      const qr = el.querySelector(".lw-mylc-qr");
      if (qr) {
        qr.style.width = `${qrSize}px`;
        qr.style.height = `${qrSize}px`;
      }
      const logo = el.querySelector(".lw-logo-house");
      if (logo) logo.style.maxHeight = `${logoMaxH}px`;
    },
    { fontSize, padTop, padX, lh, trackPx, headerMb, salesMt, qrSize, logoMaxH },
  );
  const box = await page.locator(".receipt.lw-receipt").boundingBox();
  if (!box) continue;
  const h = Math.min(Math.round(box.height), scanPng.height);
  const heightPen = Math.abs(h - scanPng.height) * 0.05;
  const shot = await page.screenshot({
    clip: { x: box.x, y: box.y, width: APP_W, height: h },
    timeout: 120_000,
    animations: "disabled",
  });
  const score = diff(scanPng, shot, h) + heightPen;
  if (score < best.score) {
    best = {
      score,
      fontSize,
      padTop,
      padX,
      lh,
      trackPx,
      headerMb,
      salesMt,
      qrSize,
      logoMaxH,
      receiptHeight: h,
    };
    if (i < 5 || score < 52) console.log(i, best);
  }
}

const out = {
  ...best,
  scanFontSize: Math.round((best.fontSize / SCAN_TO_APP) * 100) / 100,
  scanPadTop: Math.round((best.padTop / SCAN_TO_APP) * 100) / 100,
  scanPadX: Math.round((best.padX / SCAN_TO_APP) * 100) / 100,
};
fs.writeFileSync(
  path.join(root, "scans/_measure/align-lowes-lubbock-react.json"),
  JSON.stringify(out, null, 2),
);
console.log("best", out);
await browser.close();