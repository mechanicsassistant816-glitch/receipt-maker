import sharp from "sharp";
import { chromium } from "playwright";

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";

// Scan line, 576-space: ink rows 1105..1141, x 33..545
const SCAN_L = 26, SCAN_T = 1098, SCAN_W = 534, SCAN_H = 50;
const Z = 3;
const scanCrop = await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .extract({ left: SCAN_L, top: SCAN_T, width: SCAN_W, height: SCAN_H })
  .resize({ width: SCAN_W * Z, kernel: "nearest" })
  .png()
  .toBuffer();
const outW = SCAN_W * Z;

// Candidate rows: each font sized so cap height matches, tracking to match width
const cands = [
  { fam: "Share Tech Mono", weight: 700, label: "Share Tech Mono 700 (current)" },
  { fam: "Share Tech Mono", weight: 400, label: "Share Tech Mono 400" },
  { fam: "IBM Plex Mono", weight: 500, label: "IBM Plex Mono 500" },
  { fam: "Inconsolata", weight: 500, label: "Inconsolata 500" },
  { fam: "Roboto Mono", weight: 500, label: "Roboto Mono 500" },
];

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 2400, height: 1000 }, deviceScaleFactor: 3 });
await p.goto("http://localhost:5173/");
await p.waitForTimeout(1400);

await p.evaluate(async () => {
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href =
    "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;700&family=Inconsolata:wght@400;500;700&family=Roboto+Mono:wght@400;500;700&display=block";
  document.head.appendChild(l);
  await new Promise((r) => (l.onload = r));
  await Promise.all(
    ["IBM Plex Mono", "Inconsolata", "Roboto Mono"].flatMap((f) =>
      [400, 500, 700].map((w) => document.fonts.load(`${w} 20px "${f}"`)),
    ),
  );
});
await p.waitForTimeout(1200);

// For each candidate: find font-size whose cap height matches scan, then tracking to match width
const fitted = await p.evaluate(
  ({ text, targetW, cands }) => {
    // measure scan targets in canvas units: use a 100px reference and scale
    const c = document.createElement("canvas").getContext("2d");
    // scan: cap height 1105..1141 => but use ink-run measure from JS side: pass ratio instead
    const out = [];
    for (const { fam, weight } of cands) {
      const probe = `normal ${weight} 100px ${JSON.stringify(fam)}`;
      c.font = probe;
      const cap = c.measureText("H").actualBoundingBoxAscent;
      const w100 = c.measureText(text).width;
      out.push({ fam, weight, cap100: cap, w100 });
    }
    return out;
  },
  { text: TEXT, targetW: 0, cands },
);

console.log(JSON.stringify(fitted, null, 2));
await b.close();
