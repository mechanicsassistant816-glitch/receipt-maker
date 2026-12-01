/** Find default --overlay-x/y for template.html with multiply ghost on. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 576;
const scanPng = PNG.sync.read(
  fs.readFileSync(path.join(root, "scans/lowes-lubbock-live/scan.png")),
);

function diffInk(scanPng, ren, h) {
  let sum = 0,
    n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < W; x++) {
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

const url = `file:///${path
  .join(root, "scans/lowes-lubbock-live/template.html")
  .replace(/\\/g, "/")}`;
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 720, height: 2200 } });
await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => {
  document.querySelector(".no-print")?.remove();
  document.documentElement.style.setProperty("--overlay-opacity", "0.55");
});
let best = { score: Infinity, x: 0, y: 0 };
const H = Math.min(scanPng.height, 1950);
for (let y = -6; y <= 6; y++) {
  for (let x = -4; x <= 4; x++) {
    await page.evaluate(
      ({ x, y }) => {
        document.documentElement.style.setProperty("--overlay-x", `${x}px`);
        document.documentElement.style.setProperty("--overlay-y", `${y}px`);
      },
      { x, y },
    );
    const stage = await page.locator("#stage").boundingBox();
    if (!stage) continue;
    const shot = await page.screenshot({
      clip: { x: stage.x, y: stage.y, width: W, height: H },
      animations: "disabled",
    });
    const score = diffInk(scanPng, PNG.sync.read(shot), H);
    if (score < best.score) best = { score, x, y };
  }
}
console.log(best);
fs.writeFileSync(
  path.join(root, "scans/_measure/overlay-nudge-lowes-template.json"),
  JSON.stringify(best, null, 2),
);
await browser.close();