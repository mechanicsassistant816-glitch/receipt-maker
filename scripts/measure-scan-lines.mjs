/**
 * Rough text-band Y positions for thermal receipt scans (576px wide).
 * Outputs JSON line bands for calibration scripts.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SCANS = [
  "scans/lowes-lubbock-live/scan.png",
  "scans/lowe-s-home-centers/scan.png",
  "scans/home-depot-lubbock-live/scan.png",
  "scans/home-depot-reference/scan.png",
  "scans/home-depot-contractor/scan.png",
];

const SCALE = 340 / 576;

function bandRows(inkPerRow, threshold, minH = 8, gap = 6) {
  const bands = [];
  let start = -1;
  for (let y = 0; y < inkPerRow.length; y++) {
  const on = inkPerRow[y] >= threshold;
    if (on && start < 0) start = y;
    if (!on && start >= 0) {
      const h = y - start;
      if (h >= minH) {
        const prev = bands[bands.length - 1];
        if (prev && start - prev.y1 <= gap) {
          prev.y1 = y;
          prev.h = prev.y1 - prev.y0;
        } else {
          bands.push({ y0: start, y1: y, h, y340: Math.round(start * SCALE) });
        }
      }
      start = -1;
    }
  }
  return bands;
}

async function measure(rel) {
  const file = path.resolve(rel);
  const { data, info } = await sharp(file)
    .greyscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const inkPerRow = new Float32Array(h);
  const x0 = Math.floor(w * 0.08);
  const x1 = Math.floor(w * 0.92);
  const span = x1 - x0;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = x0; x < x1; x++) {
      sum += (255 - data[y * w + x]) / 255;
    }
    inkPerRow[y] = sum / span;
  }
  let threshold = 0.035;
  let bands = bandRows(inkPerRow, threshold);
  if (bands.length < 8) {
    threshold = 0.025;
    bands = bandRows(inkPerRow, threshold);
  }
  return {
    file: rel,
    width: w,
    height: h,
    height340: Math.round(h * SCALE),
    threshold,
    firstInkY: bands[0]?.y0 ?? null,
    firstInkY340: bands[0] ? Math.round(bands[0].y0 * SCALE) : null,
    bandCount: bands.length,
    bands: bands.slice(0, 40),
  };
}

const out = {};
for (const rel of SCANS) {
  out[rel] = await measure(rel);
  console.log(
    rel,
    "h=" + out[rel].height,
    "firstY=" + out[rel].firstInkY,
    "bands=" + out[rel].bandCount,
  );
}
fs.writeFileSync(
  path.resolve("scans/_measure/receipt-line-bands.json"),
  JSON.stringify(out, null, 2),
);