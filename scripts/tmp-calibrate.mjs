import sharp from "sharp";
import { chromium } from "playwright";

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";
const N = TEXT.length;

// ---------- 1. Scan: measure the line's ink box at full 576 res ----------
const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = scan.info.width, SH = scan.info.height;
const sdark = (x, y, t = 170) => scan.data[y * SW + x] < t;

const srowInk = [];
for (let y = 0; y < SH; y++) {
  let c = 0;
  for (let x = 25; x < SW - 25; x++) if (sdark(x, y)) c++;
  srowInk.push(c);
}
// the EXCLUDES line is the last full-width line before the barcode block.
// Find candidate line: search 1050..1160 for max total ink over a 24-row window.
let bestY = -1, bestScore = -1;
for (let y = 1050; y < 1150; y++) {
  let s = 0;
  for (let yy = y; yy < y + 24; yy++) s += srowInk[yy] || 0;
  if (s > bestScore) { bestScore = s; bestY = y; }
}
// expand to contiguous ink
let top = bestY, bot = bestY;
while (top > 1000 && srowInk[top - 1] > 4) top--;
while (bot < 1200 && srowInk[bot + 1] > 4) bot++;

let sl = SW, sr = -1;
for (let x = 0; x < SW; x++)
  for (let y = top; y <= bot; y++) if (sdark(x, y)) { if (x < sl) sl = x; if (x > sr) sr = x; break; }

const scanMetrics = {
  top, bot,
  inkH: bot - top + 1,
  left: sl, right: sr,
  inkW: sr - sl + 1,
  advance: +((sr - sl + 1) / N).toFixed(2),
};

// ---------- 2. Render: measure text width + glyph height ----------
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 4 });
await p.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await p.waitForTimeout(500);
await p.getByRole("button", { name: /Lowe/i }).first().click();
await p.waitForTimeout(300);
await p.getByRole("button", { name: /Load sample/i }).click();
await p.waitForTimeout(800);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);

const ren = await p.evaluate(() => {
  const el = document.querySelector(".lw-exclude");
  const cs = getComputedStyle(el);
  const range = document.createRange();
  range.selectNodeContents(el);
  const r = range.getClientRects()[0];
  return {
    fontSize: parseFloat(cs.fontSize),
    letterSpacing: parseFloat(cs.letterSpacing),
    lineHeight: parseFloat(cs.lineHeight),
    family: cs.fontFamily,
    textW: r.width,
    textH: r.height,
  };
});

const paper = await p.locator("#receipt-paper").boundingBox();
const shot = await p.locator(".lw-exclude").first().screenshot({ scale: "device" });
await b.close();

// measure glyph ink height of the rendered line
const rimg = await sharp(shot).flatten({ background: "#fffdf6" }).raw().toBuffer({ resolveWithObject: true });
let rTop = 1e9, rBot = -1;
for (let y = 0; y < rimg.info.height; y++)
  for (let x = 0; x < rimg.info.width; x++)
    if (rimg.data[(y * rimg.info.width + x) * 3] < 170) { if (y < rTop) rTop = y; if (y > rBot) rBot = y; }

const devPerCss = rimg.info.width / ren.textW;
const renInkH_css = (rBot - rTop + 1) / devPerCss;

// ---------- 3. Solve ----------
const K = 340 / 576; // 576-space -> app space
const scanW_app = scanMetrics.inkW * K;
const scanH_app = scanMetrics.inkH * K;

const scaleW = scanW_app / ren.textW;
const scaleH = scanH_app / renInkH_css;

console.log("SCAN (576-space):", JSON.stringify(scanMetrics));
console.log("SCAN (app px):    width", scanW_app.toFixed(1), " glyphH", scanH_app.toFixed(2));
console.log("RENDER (app px):  width", ren.textW.toFixed(1), " glyphH", renInkH_css.toFixed(2), " fs", ren.fontSize, " ls", ren.letterSpacing);
console.log("");
console.log("width scale needed :", scaleW.toFixed(3));
console.log("height scale needed:", scaleH.toFixed(3));
console.log("");
console.log("-> new font-size  :", (ren.fontSize * scaleH).toFixed(2), "px");
console.log("-> width at new fs:", (ren.textW * scaleH).toFixed(1), "target", scanW_app.toFixed(1));
const perChar = (scanW_app - ren.textW * scaleH) / N;
console.log("-> letter-spacing :", perChar.toFixed(3), "px  (", (perChar / ren.fontSize).toFixed(4), "em )");
console.log("");
console.log("current em-based font-size:", (ren.fontSize / 13.28).toFixed(3), "em  (parent 13.28px)");
console.log("new     em-based font-size:", ((ren.fontSize * scaleH) / 13.28).toFixed(3), "em");
