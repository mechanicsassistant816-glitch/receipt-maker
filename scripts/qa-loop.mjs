/**
 * QA loop: align scan Y, score ink diff, sweep a few Lubbock tokens, write heatmap.
 * Usage: npm run dev  →  node scripts/qa-loop.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_W = 340;
const SCAN_W = 576;

const scanBuf = await sharp(path.join(root, "scans/lowes-lubbock-live/scan.png"))
  .resize(APP_W)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

function scoreAligned(ren, shiftY, scalePct = 100) {
  const h = Math.min(scanBuf.info.height, ren.height);
  const w = Math.min(APP_W, ren.width);
  const sx = scalePct / 100;
  let inkDiff = 0;
  let inkN = 0;
  let mismatch = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rx = Math.round(x / sx);
      if (rx < 0 || rx >= w) continue;
      const sy = y + shiftY;
      if (sy < 0 || sy >= scanBuf.info.height) continue;
      const si = (scanBuf.info.width * sy + rx) * scanBuf.info.channels;
      const ri = (ren.width * y + x) << 2;
      const sg =
        (scanBuf.data[si] + scanBuf.data[si + 1] + scanBuf.data[si + 2]) / 3;
      const rg = (ren.data[ri] + ren.data[ri + 1] + ren.data[ri + 2]) / 3;
      if (sg > 248 && rg > 248) continue;
      inkN++;
      const d = Math.abs(sg - rg);
      inkDiff += d;
      if (d > 28) mismatch++;
    }
  }
  const meanInkDelta = inkN ? inkDiff / inkN : 999;
  const mismatchPctInk = inkN ? (mismatch / inkN) * 100 : 100;
  return { meanInkDelta, mismatchPctInk, inkN, h, w };
}

function heatmap(ren, shiftY, scalePct, w, h) {
  const heat = Buffer.alloc(w * h * 4);
  const sx = scalePct / 100;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hi = (w * y + x) << 2;
      const rx = Math.round(x / sx);
      const sy = y + shiftY;
      if (rx < 0 || rx >= w || sy < 0 || sy >= scanBuf.info.height) {
        heat[hi + 3] = 0;
        continue;
      }
      const si = (scanBuf.info.width * sy + rx) * scanBuf.info.channels;
      const ri = (ren.width * y + x) << 2;
      const sg =
        (scanBuf.data[si] + scanBuf.data[si + 1] + scanBuf.data[si + 2]) / 3;
      const rg = (ren.data[ri] + ren.data[ri + 1] + ren.data[ri + 2]) / 3;
      if (sg > 248 && rg > 248) {
        heat[hi + 3] = 0;
        continue;
      }
      const d = Math.abs(sg - rg);
      if (d > 28) {
        heat[hi] = 255;
        heat[hi + 1] = 0;
        heat[hi + 2] = 255;
        heat[hi + 3] = 255;
      } else heat[hi + 3] = 48;
    }
  }
  return heat;
}

async function capture(page) {
  const box = await page.locator("#receipt-paper").boundingBox();
  if (!box) throw new Error("No #receipt-paper");
  const shot = await page.screenshot({
    clip: {
      x: box.x,
      y: box.y,
      width: Math.min(APP_W, box.width),
      height: Math.min(2200, box.height),
    },
  });
  return PNG.sync.read(await sharp(shot).png().toBuffer());
}

async function applyTokens(page, patch) {
  await page.evaluate((p) => {
    const el = document.querySelector(".receipt.lw-receipt--lubbock-live");
    if (!el) return;
    if (p.scaleX != null) {
      el.style.transform = `scaleX(${p.scaleX})`;
      el.style.setProperty("--lw-scale-x", String(p.scaleX));
    }
    if (p.afterCaptionDrop != null) {
      el.style.setProperty("--lw-after-caption-drop", `${p.afterCaptionDrop}px`);
    }
    if (p.saleMt != null) {
      el.style.setProperty("--lw-sale-mt", `${p.saleMt}px`);
    }
    if (p.addressMt != null) {
      el.style.setProperty("--lw-address-mt", `${p.addressMt}px`);
    }
    if (p.cityMt != null) {
      el.style.setProperty("--lw-city-mt", `${p.cityMt}px`);
    }
  }, patch);
}

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1280, height: 2400 },
  deviceScaleFactor: 1,
});
const devBase = process.env.RECEIPT_MAKER_DEV_URL || "http://localhost:5173/";
await page.goto(devBase);
await page.getByRole("button", { name: "Lowe's", exact: true }).click();
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(700);

let ren = await capture(page);

let bestAlign = { shiftY: 0, scalePct: 100, meanInkDelta: Infinity };
for (const scalePct of [96, 98, 100, 102, 104]) {
  for (let shiftY = -80; shiftY <= 80; shiftY++) {
    const s = scoreAligned(ren, shiftY, scalePct);
    if (s.meanInkDelta < bestAlign.meanInkDelta) {
      bestAlign = { shiftY, scalePct, ...s };
    }
  }
}

console.log("Align pass:", {
  shiftY: bestAlign.shiftY,
  overlayScalePct: bestAlign.scalePct,
  meanInkDelta: Math.round(bestAlign.meanInkDelta * 100) / 100,
  mismatchPctInk: Math.round(bestAlign.mismatchPctInk * 100) / 100,
});

const scaleXBase = 0.86;
const toApp = (px576) => Math.round((px576 * APP_W) / SCAN_W * 100) / 100;

const candidates = [{ label: "baseline", patch: {} }];
for (const dx of [-0.02, -0.01, 0.01, 0.02]) {
  candidates.push({
    label: `scaleX${dx > 0 ? "+" : ""}${dx}`,
    patch: { scaleX: scaleXBase + dx },
  });
}
for (const drop of [-2, 2, 4]) {
  candidates.push({
    label: `afterCaption${drop > 0 ? "+" : ""}${drop}`,
    patch: {
      afterCaptionDrop: toApp(39.875 + drop),
    },
  });
}
for (const sale of [-1, 1]) {
  candidates.push({
    label: `saleMt${sale > 0 ? "+" : ""}${sale}`,
    patch: { saleMt: toApp(45.72 + sale * 3.4) },
  });
}

let bestToken = {
  label: "baseline",
  patch: {},
  ...bestAlign,
};
let bestRen = ren;
for (const c of candidates) {
  await applyTokens(page, c.patch);
  await page.waitForTimeout(80);
  ren = await capture(page);
  let localBest = { meanInkDelta: Infinity, shiftY: bestAlign.shiftY };
  for (let shiftY = bestAlign.shiftY - 6; shiftY <= bestAlign.shiftY + 6; shiftY++) {
    const s = scoreAligned(ren, shiftY, bestAlign.scalePct);
    if (s.meanInkDelta < localBest.meanInkDelta) {
      localBest = { shiftY, ...s };
    }
  }
  if (localBest.meanInkDelta < bestToken.meanInkDelta) {
    bestToken = { label: c.label, patch: c.patch, ...localBest };
    bestRen = ren;
  }
}

await browser.close();

const outDir = path.join(root, "scans/_measure");
fs.mkdirSync(outDir, { recursive: true });

const report = {
  preset: "lowes-lubbock-live",
  align: {
    shiftY: bestToken.shiftY,
    recommendedOverlayY: bestToken.shiftY,
    recommendedOverlayScale: bestToken.scalePct ?? bestAlign.scalePct,
  },
  tokens: bestToken.patch,
  winningLabel: bestToken.label,
  meanInkDelta: Math.round(bestToken.meanInkDelta * 100) / 100,
  mismatchPctInk: Math.round(bestToken.mismatchPctInk * 100) / 100,
  overlayNote:
    "Set Drag scan Y to recommendedOverlayY for difference QA; bake layout tokens separately.",
  at: new Date().toISOString(),
};

const heat = heatmap(
  bestRen,
  bestToken.shiftY,
  bestToken.scalePct,
  bestToken.w,
  bestToken.h,
);
await sharp(Buffer.from(heat), {
  raw: { width: bestToken.w, height: bestToken.h, channels: 4 },
})
  .png()
  .toFile(path.join(outDir, "qa-diff-lowes-lubbock-live.png"));

fs.writeFileSync(
  path.join(outDir, "qa-loop-lowes-lubbock-live.json"),
  JSON.stringify(report, null, 2),
);
fs.writeFileSync(
  path.join(outDir, "qa-diff-lowes-lubbock-live.json"),
  JSON.stringify(report, null, 2),
);

console.log(JSON.stringify(report, null, 2));