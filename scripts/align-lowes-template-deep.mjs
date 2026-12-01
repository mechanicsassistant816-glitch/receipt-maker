/**
 * Deeper sweep: typography + vertical rhythm for lowes template @576px
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const W = 576;
const scanPng = PNG.sync.read(
  fs.readFileSync(path.join(root, "scans/lowes-lubbock-live/scan.png")),
);

function diffMask(scanPng, renderBuf, clipH, y0 = 0, y1 = clipH) {
  const ren = PNG.sync.read(renderBuf);
  const w = Math.min(W, scanPng.width, ren.width);
  const h = Math.min(y1, clipH, scanPng.height, ren.height);
  let sum = 0;
  let n = 0;
  for (let y = y0; y < h; y++) {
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
  viewport: { width: 720, height: 2600 },
  deviceScaleFactor: 1,
});
await page.goto(templateUrl, { waitUntil: "networkidle" });
await page.evaluate(() => {
  document.getElementById("ghost")?.remove();
  document.querySelector(".no-print")?.remove();
});
await page.waitForTimeout(800);

const base = JSON.parse(
  fs.readFileSync(
    path.join(root, "scans/_measure/align-lowes-template-576.json"),
    "utf8",
  ),
);

async function apply(p) {
  await page.evaluate((p) => {
    const root = document.documentElement;
    const set = (k, v) => root.style.setProperty(k, v);
    set("--font-size", `${p.fontSize}px`);
    set("--pad-top", `${p.padTop}px`);
    set("--pad-x", `${p.padX}px`);
    set("--pad-bottom", `${p.padBottom}px`);
    set("--line-height", `${p.lineHeight}px`);
    set("--scale-x", String(p.scaleX));
    set("--letter-spacing", `${p.letterSpacing}px`);
    set("--section-gap", `${p.sectionGap}px`);
    set("--row-gap", `${p.rowGap}px`);
    const logo = document.querySelector(".logo");
    if (logo) logo.style.width = `${p.logoPct}%`;
    const qr = document.querySelector(".qr");
    if (qr) {
      qr.style.width = `${p.qrPx}px`;
      qr.style.height = `${p.qrPx}px`;
      qr.style.marginTop = `${p.qrMt}px`;
      qr.style.marginBottom = `${p.qrMb}px`;
    }
    const cap = document.querySelector(".qr-caption");
    if (cap) cap.style.marginBottom = `${p.capMb}px`;
    const bc = document.querySelector(".barcode-wrap");
    if (bc) bc.style.marginTop = `${p.barcodeMt}px`;
    const fb = document.querySelector(".feedback");
    if (fb) fb.style.fontSize = `${p.feedbackEm}em`;
    const lg = document.querySelector(".legal");
    if (lg) lg.style.fontSize = `${p.legalEm}em`;
  }, p);
}

let best = { ...base, score: Infinity };
const r = (a, b, step = 0.01) => {
  const n = Math.round((a + Math.random() * (b - a)) / step) * step;
  return n;
};

for (let i = 0; i < 600; i++) {
  const p = {
    fontSize: r(20.5, 22.5, 0.5),
    padTop: [7, 8, 9, 10][Math.floor(Math.random() * 4)],
    padX: [13, 14, 15][Math.floor(Math.random() * 3)],
    padBottom: [17, 18, 19, 20][Math.floor(Math.random() * 4)],
    lineHeight: r(23, 25, 0.5),
    scaleX: r(0.96, 0.99, 0.005),
    letterSpacing: r(0.2, 0.36, 0.01),
    logoPct: [76, 77, 78, 79][Math.floor(Math.random() * 4)],
    qrPx: [172, 174, 176, 178, 180][Math.floor(Math.random() * 5)],
    sectionGap: [4, 5, 6, 7][Math.floor(Math.random() * 4)],
    rowGap: [1, 2, 3][Math.floor(Math.random() * 3)],
    qrMt: [4, 5, 6][Math.floor(Math.random() * 3)],
    qrMb: [2, 3, 4][Math.floor(Math.random() * 3)],
    capMb: [6, 7, 8, 9][Math.floor(Math.random() * 4)],
    barcodeMt: [8, 9, 10, 11, 12][Math.floor(Math.random() * 5)],
    feedbackEm: r(0.84, 0.92, 0.01),
    legalEm: r(0.92, 0.98, 0.01),
  };
  await apply(p);
  const stage = await page.locator("#stage").boundingBox();
  if (!stage) continue;
  const clipH = Math.round(stage.height);
  const heightPen = Math.abs(clipH - scanPng.height) * 0.08;
  const shot = await page.screenshot({
    clip: { x: stage.x, y: stage.y, width: W, height: Math.min(clipH, scanPng.height) },
    animations: "disabled",
  });
  const textScore = diffMask(scanPng, shot, scanPng.height, 520, scanPng.height);
  const midScore = diffMask(scanPng, shot, scanPng.height, 400, 1100);
  const fullScore = diffMask(scanPng, shot, Math.min(clipH, scanPng.height));
  const score = fullScore * 0.55 + midScore * 0.35 + textScore * 0.1 + heightPen;
  if (score < best.score) {
    best = { score, ...p, clipH, fullScore, midScore, textScore, heightPen };
    console.log(i, best);
  }
}

fs.writeFileSync(
  path.join(root, "scans/_measure/align-lowes-template-576.json"),
  JSON.stringify(best, null, 2),
);
console.log("final", best);
await browser.close();