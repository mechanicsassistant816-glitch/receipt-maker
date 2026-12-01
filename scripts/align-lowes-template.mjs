/**
 * Pixel-align scans/lowes-lubbock-live/template.html @ 576px vs scan.png
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const W = 576;
const scanPng = PNG.sync.read(
  fs.readFileSync(path.join(root, "scans/lowes-lubbock-live/scan.png")),
);

function diff(scanPng, renderBuf, clipH) {
  const ren = PNG.sync.read(renderBuf);
  const w = Math.min(W, scanPng.width, ren.width);
  const h = Math.min(clipH, scanPng.height, ren.height);
  let sum = 0;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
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

const templateUrl = `file:///${path
  .join(root, "scans/lowes-lubbock-live/template.html")
  .replace(/\\/g, "/")}`;

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 720, height: 2400 },
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(120_000);
await page.goto(templateUrl, { waitUntil: "networkidle" });
await page.evaluate(() => {
  const g = document.getElementById("ghost");
  if (g) g.style.display = "none";
  const np = document.querySelector(".no-print");
  if (np) np.style.display = "none";
});
await page.waitForTimeout(600);

let best = { score: Infinity };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const r = (a, b) => a + Math.random() * (b - a);

for (let i = 0; i < 400; i++) {
  const fontSize = pick([21, 21.5, 22, 22.5, 23]);
  const padTop = pick([6, 7, 8, 9, 10]);
  const padX = pick([12, 13, 14, 15, 16]);
  const padBottom = pick([16, 17, 18, 19, 20]);
  const lineHeight = pick([23, 24, 25, 26]);
  const scaleX = r(0.965, 1.0);
  const letterSpacing = r(0.22, 0.42);
  const logoPct = pick([76, 77, 78, 79, 80]);
  const qrPx = pick([170, 172, 174, 176, 178, 180, 182]);
  const sectionGap = pick([5, 6, 7]);
  const headerMb = pick([6, 7, 8, 9, 10]);
  const qrMt = pick([4, 5, 6, 7]);

  await page.evaluate(
    ({
      fontSize,
      padTop,
      padX,
      padBottom,
      lineHeight,
      scaleX,
      letterSpacing,
      logoPct,
      qrPx,
      sectionGap,
      headerMb,
      qrMt,
    }) => {
      const root = document.documentElement;
      root.style.setProperty("--font-size", `${fontSize}px`);
      root.style.setProperty("--pad-top", `${padTop}px`);
      root.style.setProperty("--pad-x", `${padX}px`);
      root.style.setProperty("--pad-bottom", `${padBottom}px`);
      root.style.setProperty("--line-height", `${lineHeight}px`);
      root.style.setProperty("--scale-x", String(scaleX));
      root.style.setProperty("--letter-spacing", `${letterSpacing}px`);
      root.style.setProperty("--section-gap", `${sectionGap}px`);
      const logo = document.querySelector(".logo");
      if (logo) logo.style.width = `${logoPct}%`;
      const qr = document.querySelector(".qr");
      if (qr) {
        qr.style.width = `${qrPx}px`;
        qr.style.height = `${qrPx}px`;
        qr.style.marginTop = `${qrMt}px`;
      }
      const lock = document.querySelector("header.section");
      if (lock) lock.style.marginBottom = `${headerMb}px`;
    },
    {
      fontSize,
      padTop,
      padX,
      padBottom,
      lineHeight,
      scaleX,
      letterSpacing,
      logoPct,
      qrPx,
      sectionGap,
      headerMb,
      qrMt,
    },
  );

  const stage = await page.locator("#stage").boundingBox();
  if (!stage) continue;
  const clipH = Math.min(Math.round(stage.height), scanPng.height);
  const shot = await page.screenshot({
    clip: { x: stage.x, y: stage.y, width: W, height: clipH },
    timeout: 120_000,
    animations: "disabled",
  });
  const score = diff(scanPng, shot, clipH);
  if (score < best.score) {
    best = {
      score,
      fontSize,
      padTop,
      padX,
      padBottom,
      lineHeight,
      scaleX,
      letterSpacing,
      logoPct,
      qrPx,
      sectionGap,
      headerMb,
      qrMt,
      clipH,
    };
    if (i % 20 === 0 || score < 28) console.log("iter", i, best);
  }
}

const out = path.join(root, "scans/_measure/align-lowes-template-576.json");
fs.writeFileSync(out, JSON.stringify(best, null, 2));
console.log("best", best);
await browser.close();