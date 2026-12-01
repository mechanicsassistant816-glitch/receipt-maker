/**
 * Fast ink-only diff sweep for Lubbock live scans only (Lowe's + Home Depot).
 * Usage: node scripts/align-lubbock.mjs [lowes|hd]
 */
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const which = process.argv[2] || "both";

const PRESETS = {
  lowes: {
    tab: "Lowe's",
    scan: "scans/lowes-lubbock-live/scan.png",
    out: "scans/_measure/align-lowes-lubbock-live.json",
    styleSelect: null,
    selectors: [".lw-header-band"],
  },
  hd: {
    tab: "Home Depot",
    scan: "scans/home-depot-lubbock-live/scan.png",
    out: "scans/_measure/align-hd-lubbock-live.json",
    styleSelect: "lubbock-live",
    selectors: [".hd-header-band"],
  },
};

const APP_W = 340;

function diffScore(scanPng, renderBuf, height) {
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
      if (sGray > 248) continue;
      sum += Math.abs(sGray - rGray);
      n++;
    }
  }
  return n ? sum / n : 999;
}

async function runPreset(id) {
  const preset = PRESETS[id];
  const scanPng = PNG.sync.read(
    await sharp(path.resolve(preset.scan)).resize(APP_W).png().toBuffer(),
  );

  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 2200 } });
  await page.goto("http://localhost:5173/");
  await page.getByRole("button", { name: preset.tab, exact: true }).click();
  if (preset.styleSelect) {
    await page.locator("select").first().selectOption(preset.styleSelect);
  }
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.waitForTimeout(500);

  await page.evaluate(() => {
    const input = document.querySelector('.overlay-controls input[type="checkbox"]');
    if (input?.checked) input.click();
  });

  let best = { score: Infinity };
  const fontSizes = [9, 9.5, 10, 10.25, 10.5, 10.75, 11, 11.5];
  const padTops = [4, 6, 7, 8, 9, 10, 11, 12];
  const padXs = [8, 9, 10, 11, 12];
  const lhs = [1.12, 1.14, 1.16, 1.18];
  const bandMargins = [-4, -2, 0, 2, 4];

  for (const fontSize of fontSizes) {
    for (const padTop of padTops) {
      for (const padX of padXs) {
        for (const lh of lhs) {
          for (const bandMb of bandMargins) {
            await page.evaluate(
              ({ fontSize, padTop, padX, lh, bandMb, selectors }) => {
                const el = document.querySelector(".receipt");
                if (!el) return;
                el.style.fontSize = `${fontSize}px`;
                el.style.paddingTop = `${padTop}px`;
                el.style.paddingLeft = `${padX}px`;
                el.style.paddingRight = `${padX}px`;
                el.style.lineHeight = `${lh}`;
                el.style.letterSpacing = "-0.02em";
                for (const sel of selectors) {
                  const band = el.querySelector(sel);
                  if (band) band.style.marginBottom = `${bandMb}px`;
                }
              },
              { fontSize, padTop, padX, lh, bandMb, selectors: preset.selectors },
            );
            const box = await page.locator(".receipt").boundingBox();
            if (!box) continue;
            const h = Math.min(Math.round(box.height), scanPng.height);
            const shot = await page.screenshot({
              clip: { x: box.x, y: box.y, width: APP_W, height: h },
            });
            const score = diffScore(scanPng, shot, h);
            if (score < best.score) {
              best = { score, fontSize, padTop, padX, lh, bandMb };
            }
          }
        }
      }
    }
  }

  fs.writeFileSync(path.resolve(preset.out), JSON.stringify(best, null, 2));
  console.log(id, best);
  await browser.close();
}

const run = [];
if (which === "both" || which === "lowes") run.push("lowes");
if (which === "both" || which === "hd") run.push("hd");

for (const id of run) await runPreset(id);