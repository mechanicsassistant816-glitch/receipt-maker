import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const dark = (x, y, t = 140) => data[y * W + x] < t;

// Locate the EXCLUDES line: search 850..960 for the row with max ink
let bestY = -1, bestC = -1;
for (let y = 850; y < 960; y++) {
  let c = 0;
  for (let x = 30; x < W - 30; x++) if (dark(x, y)) c++;
  if (c > bestC) { bestC = c; bestY = y; }
}
// expand up/down while ink present
let top = bestY, bot = bestY;
while (top > 0 && (() => { let c = 0; for (let x = 30; x < W - 30; x++) if (dark(x, top - 1)) c++; return c > 4; })()) top--;
while (bot < H - 1 && (() => { let c = 0; for (let x = 30; x < W - 30; x++) if (dark(x, bot + 1)) c++; return c > 4; })()) bot++;

let x0 = W, x1 = -1;
for (let x = 0; x < W; x++) {
  for (let y = top; y <= bot; y++) if (dark(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; break; }
}

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";
const capH = bot - top + 1;
const span = x1 - x0 + 1;
console.log(JSON.stringify({
  line: { top, bot, capH },
  x: { x0, x1, span },
  chars: TEXT.length,
  advance: +(span / TEXT.length).toFixed(3),
  advanceOverCap: +(span / TEXT.length / capH).toFixed(3),
  capOverAdvance: +(capH / (span / TEXT.length)).toFixed(3),
  // in app space (340 / 576)
  appCapH: +(capH * 340 / 576).toFixed(2),
  appAdvance: +(span / TEXT.length * 340 / 576).toFixed(2),
}, null, 2));
