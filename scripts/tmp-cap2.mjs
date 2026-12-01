import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const dark = (x, y, t = 165) => data[y * W + x] < t;

// Row ink profile for the whole page, in 576-space, restricted to a central column band
// so we only measure tall glyph bodies (capitals) and avoid rule lines.
const rows = [];
for (let y = 0; y < info.height; y++) {
  let c = 0;
  for (let x = 120; x < 460; x++) if (dark(x, y)) c++;
  rows.push(c);
}

// find runs of blank rows to delimit lines
const lines = [];
let s = -1;
for (let y = 0; y < rows.length; y++) {
  if (rows[y] > 0) { if (s < 0) s = y; }
  else if (s >= 0) { lines.push([s, y - 1]); s = -1; }
}
if (s >= 0) lines.push([s, rows.length - 1]);

const heights = lines.map(([a, b]) => b - a + 1);
const hist = {};
for (const h of heights) hist[h] = (hist[h] || 0) + 1;
console.log("line count", lines.length);
console.log("height histogram", JSON.stringify(hist));
const typical = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log("most common heights:", JSON.stringify(typical));
