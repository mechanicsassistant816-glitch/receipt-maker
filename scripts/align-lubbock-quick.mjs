import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import sharp from "sharp";
import { chromium } from "playwright";

const preset = process.argv[2] === "hd"
  ? {
      tab: "Home Depot",
      scan: "scans/home-depot-lubbock-live/scan.png",
      out: "scans/_measure/align-hd-lubbock-live.json",
      styleSelect: "lubbock-live",
      bandSel: ".hd-header-band",
    }
  : {
      tab: "Lowe's",
      scan: "scans/lowes-lubbock-live/scan.png",
      out: "scans/_measure/align-lowes-lubbock-live.json",
      styleSelect: null,
      bandSel: ".lw-header-band",
    };

const APP_W = 340;
const scanPng = PNG.sync.read(
  await sharp(path.resolve(preset.scan)).resize(APP_W).png().toBuffer(),
);

function diff(scanPng, renderBuf, height) {
  const ren = PNG.sync.read(renderBuf);
  const h = Math.min(height, scanPng.height, ren.height);
  let sum = 0, n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < APP_W; x++) {
      const si = (scanPng.width * y + x) << 2;
      const ri = (ren.width * y + x) << 2;
      const sg = (scanPng.data[si] + scanPng.data[si + 1] + scanPng.data[si + 2]) / 3;
      const rg = (ren.data[ri] + ren.data[ri + 1] + ren.data[ri + 2]) / 3;
      if (sg > 248) continue;
      sum += Math.abs(sg - rg);
      n++;
    }
  }
  return n ? sum / n : 999;
}

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1280, height: 1200 },
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(90_000);
await page.goto("http://localhost:5173/");
await page.getByRole("button", { name: preset.tab, exact: true }).click();
if (preset.styleSelect) {
  await page.locator("select").first().selectOption(preset.styleSelect);
}
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(400);

let best = { score: Infinity };
const rnd = () => Math.random();
for (let i = 0; i < 180; i++) {
  const fontSize = 9.5 + rnd() * 2;
  const padTop = 4 + Math.floor(rnd() * 10);
  const padX = 8 + Math.floor(rnd() * 5);
  const lh = 1.12 + rnd() * 0.08;
  const bandMb = -3 + Math.floor(rnd() * 7);
  const track = -0.05 + rnd() * 0.04;
  await page.evaluate(
    ({ fontSize, padTop, padX, lh, bandMb, track, bandSel }) => {
      const el = document.querySelector(".receipt");
      if (!el) return;
      el.style.fontSize = `${fontSize}px`;
      el.style.paddingTop = `${padTop}px`;
      el.style.paddingLeft = `${padX}px`;
      el.style.paddingRight = `${padX}px`;
      el.style.lineHeight = `${lh}`;
      el.style.letterSpacing = `${track}em`;
      const band = el.querySelector(bandSel);
      if (band) band.style.marginBottom = `${bandMb}px`;
    },
    { fontSize, padTop, padX, lh, bandMb, track, bandSel: preset.bandSel },
  );
  const box = await page.locator(".receipt").boundingBox();
  if (!box) continue;
  const h = Math.min(Math.round(box.height), scanPng.height);
  const shot = await page.screenshot({
    clip: { x: box.x, y: box.y, width: APP_W, height: h },
    timeout: 90_000,
    animations: "disabled",
  });
  const score = diff(scanPng, shot, h);
  if (score < best.score) best = { score, fontSize, padTop, padX, lh, bandMb, track };
}

fs.writeFileSync(path.resolve(preset.out), JSON.stringify(best, null, 2));
console.log(preset.tab, best);
await browser.close();