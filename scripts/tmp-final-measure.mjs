import sharp from "sharp";
import { chromium } from "playwright";

const S = 576;

async function inkBox(raw, W, H, y0, y1, x0, x1, t = 170) {
  const rowInk = [];
  for (let y = 0; y < H; y++) {
    let c = 0;
    for (let x = x0; x < x1; x++) if (raw[y * W + x] < t) c++;
    rowInk.push(c);
  }
  // contiguous bands inside [y0,y1)
  const bands = [];
  let s = -1;
  for (let y = y0; y < y1; y++) {
    if (rowInk[y] >= 2) { if (s < 0) s = y; }
    else if (s >= 0) { bands.push([s, y - 1]); s = -1; }
  }
  if (s >= 0) bands.push([s, y1 - 1]);

  return bands.map(([a, b]) => {
    let left = W, right = -1, ink = 0;
    for (let x = x0; x < x1; x++)
      for (let y = a; y <= b; y++)
        if (raw[y * W + x] < t) {
          ink++;
          if (x < left) left = x; if (x > right) right = x;
          break;
        }
    return { a, b, h: b - a + 1, left, right, w: right - left + 1, ink };
  }).filter((m) => m.ink > 60);
}

// ---- scan ----
const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const sBands = await inkBox(scan.data, scan.info.width, scan.info.height, 1040, 1150, 25, 560);

// ---- render, forced to exactly 576 px wide ----
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 4 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(900);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);
const paper = await p.locator("#receipt-paper").boundingBox();
const ex = await p.locator(".lw-exclude").first().boundingBox();
const shot = await p.locator("#receipt-paper").screenshot({ scale: "device" });
await b.close();

const k = S / paper.width;
const ren = await sharp(shot).flatten({ background: "#fffdf6" }).resize(S).raw().toBuffer({ resolveWithObject: true });
const exTop = Math.round((ex.y - paper.y) * k);
const rBands = await inkBox(ren.data, ren.info.width, ren.info.height, Math.max(0, exTop - 20), Math.min(ren.info.height, exTop + 40), 8, 568);

const fmt = (n, arr) => {
  console.log(`\n${n}:`);
  for (const m of arr) console.log(`  y${m.a}-${m.b} h${m.h} w${m.w} x${m.left}..${m.right} ink${m.ink}`);
};
fmt("SCAN bands 1040-1150", sBands);
fmt("RENDER bands around .lw-exclude", rBands);
console.log("\nexclude css box:", JSON.stringify(ex), "paper", JSON.stringify(paper), "k", k.toFixed(3));
