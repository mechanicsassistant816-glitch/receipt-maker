/**
 * Sweeps receipt font-size / padding on the dev app and scores difference vs scan.
 * Usage: node scripts/auto-align-preview.mjs lowes-lubbock-live
 */
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const PRESETS = {
  "lowes-lubbock-live": {
    tab: "Lowe's",
    scan: "scans/lowes-lubbock-live/scan.png",
    styleSelect: null,
  },
  "lowes-psc": {
    tab: "Lowe's",
    scan: "scans/lowe-s-home-centers/scan.png",
    styleSelect: "psc-reference",
  },
  "hd-lubbock-live": {
    tab: "Home Depot",
    scan: "scans/home-depot-lubbock-live/scan.png",
    styleSelect: "lubbock-live",
  },
  "hd-retail": {
    tab: "Home Depot",
    scan: "scans/home-depot-reference/scan.png",
    styleSelect: "retail",
  },
  "hd-contractor": {
    tab: "Home Depot",
    scan: "scans/home-depot-contractor/scan.png",
    styleSelect: "contractor",
  },
};

const id = process.argv[2] || "lowes-lubbock-live";
const preset = PRESETS[id];
if (!preset) {
  console.error("Unknown preset", id);
  process.exit(1);
}

const APP_W = 340;
const scanBuf = await sharp(path.resolve(preset.scan))
  .resize(APP_W)
  .png()
  .toBuffer();
const scanPng = PNG.sync.read(scanBuf);

function diffScore(renderBuf, height) {
  const ren = PNG.sync.read(renderBuf);
  const h = Math.min(height, scanPng.height, ren.height);
  let sum = 0;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < APP_W; x++) {
      const si = (scanPng.width * y + x) << 2;
      const ri = (ren.width * y + x) << 2;
      const sGray =
        (scanPng.data[si] + scanPng.data[si + 1] + scanPng.data[si + 2]) / 3;
      const rGray =
        (ren.data[ri] + ren.data[ri + 1] + ren.data[ri + 2]) / 3;
      const ink = sGray < 248;
      if (!ink) continue;
      sum += Math.abs(sGray - rGray);
      n++;
    }
  }
  return n ? sum / n : 999;
}

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } });
await page.goto("http://localhost:5173/");
await page.getByRole("button", { name: preset.tab, exact: true }).click();
if (preset.styleSelect) {
  await page.locator("select").first().selectOption(preset.styleSelect);
}
await page.waitForTimeout(400);

// Turn overlay off
await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button, label")].find(
    (n) => n.textContent?.includes("Overlay"),
  );
  const input = document.querySelector('.overlay-tools input[type="checkbox"]');
  if (input && input.checked) input.click();
});

let best = { score: Infinity };
for (const fontSize of [9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13]) {
  for (const padTop of [6, 8, 10, 12, 14, 16, 18]) {
    for (const padX of [8, 10, 11, 12, 14]) {
      for (const lh of [1.1, 1.13, 1.16, 1.18, 1.22]) {
        for (const trackingEm of [-0.05, -0.04, -0.03, -0.02, -0.015, 0]) {
      await page.evaluate(
        ({ fontSize, padTop, padX, lh, trackingEm }) => {
          const el = document.querySelector(".receipt");
          if (!el) return;
          el.style.fontSize = `${fontSize}px`;
          el.style.paddingTop = `${padTop}px`;
          el.style.paddingLeft = `${padX}px`;
          el.style.paddingRight = `${padX}px`;
          el.style.lineHeight = `${lh}`;
          el.style.letterSpacing = `${trackingEm}em`;
        },
        { fontSize, padTop, padX, lh, trackingEm },
      );
      const box = await page.locator(".receipt").boundingBox();
      if (!box) continue;
      const shot = await page.screenshot({
        clip: {
          x: box.x,
          y: box.y,
          width: APP_W,
          height: Math.min(box.height, scanPng.height),
        },
      });
      const score = diffScore(shot, Math.min(box.height, scanPng.height));
      if (score < best.score) {
        best = { score, fontSize, padTop, padX, lh, trackingEm };
      }
        }
      }
    }
  }
}

console.log(id, JSON.stringify(best, null, 2));
fs.writeFileSync(
  path.resolve(`scans/_measure/align-${id}.json`),
  JSON.stringify(best, null, 2),
);
await browser.close();