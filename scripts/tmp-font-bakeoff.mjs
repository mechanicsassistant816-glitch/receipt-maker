import sharp from "sharp";
import { chromium } from "playwright";

const APP_W = 340;
const SCAN = "scans/lowes-lubbock-live/scan.png";

// Reference ink mask, app space (340 px wide)
const scanRaw = await sharp(SCAN)
  .resize(APP_W, undefined, { kernel: "lanczos3" })
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const SW = scanRaw.info.width;
const SH = scanRaw.info.height;
const scanInk = new Uint8Array(SW * SH);
for (let i = 0; i < SW * SH; i++) scanInk[i] = scanRaw.data[i] < 150 ? 1 : 0;

const Y0 = 380, Y1 = Math.min(SH, 1000); // body region

function score(raw, RW, RH, dy) {
  let match = 0, tot = 0, a = 0, b = 0;
  for (let y = Y0; y < Y1; y++) {
    const sy = y + dy;
    if (sy < 0 || sy >= SH) continue;
    for (let x = 0; x < Math.min(RW, SW); x++) {
      const p = raw[y * RW + x] < 150 ? 1 : 0;
      const q = scanInk[sy * SW + x];
      if (p) a++;
      if (q) b++;
      if (p === q) match++;
      tot++;
    }
  }
  return { iou: match / tot, inkRen: a, inkScan: b };
}

const fonts = [
  ["Share Tech Mono", 1],
  ["IBM Plex Mono", 0],
  ["Roboto Mono", 0],
  ["Inconsolata", 0],
  ["Fira Mono", 0],
  ["Space Mono", 0],
  ["B612 Mono", 0],
  ["DM Mono", 0],
  ["Azeret Mono", 0],
  ["Chivo Mono", 0],
  ["Martian Mono", 0],
  ["Sometype Mono", 0],
  ["Spline Sans Mono", 0],
  ["Courier Prime", 0],
  ["Cousine", 0],
];

const gf = [
  "IBM+Plex+Mono:wght@400;500;700",
  "Roboto+Mono:wght@400;500;700",
  "Inconsolata:wght@400;500;700",
  "Fira+Mono:wght@400;500;700",
  "Space+Mono:wght@400;700",
  "B612+Mono:wght@400;700",
  "DM+Mono:wght@400;500",
  "Azeret+Mono:wght@400;500;700",
  "Chivo+Mono:wght@400;500;700",
  "Martian+Mono:wght@400;500;700",
  "Sometype+Mono:wght@400;500;700",
  "Spline+Sans+Mono:wght@400;500;700",
  "Courier+Prime:wght@400;700",
  "Cousine:wght@400;700",
].map((f) => `family=${f}`).join("&");

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });

await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(800);

// load Google fonts inside the page
await p.evaluate(async (url) => {
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?${url}&display=block`;
  document.head.appendChild(l);
  await new Promise((r) => (l.onload = r));
  await Promise.all(
    ["Roboto Mono", "Inconsolata", "Fira Mono", "Space Mono", "B612 Mono", "DM Mono",
     "Azeret Mono", "Chivo Mono", "Martian Mono", "Sometype Mono", "Spline Sans Mono",
     "Courier Prime", "Cousine", "IBM Plex Mono"]
      .flatMap((f) => [`400 20px "${f}"`, `700 20px "${f}"`])
      .map((s) => { try { return document.fonts.load(s); } catch { return null; } }),
  );
}, gf);
await p.waitForTimeout(1500);

const results = [];
for (const [fam, weight] of fonts) {
  await p.evaluate(
    ({ fam, weight }) => {
      document.querySelectorAll("style[data-probe]").forEach((n) => n.remove());
      const i = document.querySelector(".reference-overlay");
      if (i) i.style.display = "none";
      const s = document.createElement("style");
      s.dataset.probe = "1";
      s.textContent = `.receipt.lw-receipt--lubbock-live, .receipt.lw-receipt--lubbock-live * {
        font-family: ${JSON.stringify(fam)}, monospace !important;
        font-weight: ${weight ? 700 : 400} !important;
      }`;
      document.head.appendChild(s);
    },
    { fam, weight },
  );
  await p.waitForTimeout(220);
  const shot = await p.locator("#receipt-paper").screenshot({ scale: "css" });
  const r = await sharp(shot)
    .flatten({ background: "#fffdf6" })
    .resize(APP_W, undefined, { kernel: "lanczos3" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let best = null;
  for (let dy = -24; dy <= 24; dy++) {
    const s = score(r.data, r.info.width, r.info.height, dy);
    if (!best || s.iou > best.iou) best = { ...s, dy };
  }
  results.push({ fam, weight: weight ? 700 : 400, ...best });
  console.log(`${fam} ${weight ? 700 : 400}`.padEnd(32), "IoU", best.iou.toFixed(4), "ink", best.inkRen, "/", best.inkScan);
}

await b.close();
console.log("\n--- ranked ---");
[...results].sort((a, c) => c.iou - a.iou).forEach((r, i) =>
  console.log(`${String(i + 1).padStart(2)}. ${r.iou.toFixed(4)}  ${r.fam} ${r.weight}`));
