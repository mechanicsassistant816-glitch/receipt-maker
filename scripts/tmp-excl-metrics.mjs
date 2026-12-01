import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const dark = (x, y, t = 165) => data[y * W + x] < t;

// EXCLUDES line: locate its exact ink rows by scanning a narrow column range
// that only that line occupies (it is the widest line in the 1050..1145 band)
let bestY = -1, bestInk = -1;
for (let y = 1040; y < 1160; y++) {
  let c = 0;
  for (let x = 30; x < 570; x++) if (dark(x, y)) c++;
  if (c > bestInk) { bestInk = c; bestY = y; }
}
let top = bestY, bot = bestY;
const rowInk = (y) => { let c = 0; for (let x = 30; x < 570; x++) if (dark(x, y)) c++; return c; };
while (top > 1000 && rowInk(top - 1) > 2) top--;
while (bot < 1200 && rowInk(bot + 1) > 2) bot++;

let x0 = W, x1 = -1;
for (let x = 0; x < W; x++)
  for (let y = top; y <= bot; y++) if (dark(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; break; }

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";
const capH = bot - top + 1;
console.log(JSON.stringify({
  top, bot, capH,
  x0, x1, w: x1 - x0 + 1,
  chars: TEXT.length,
  advance: +((x1 - x0 + 1) / TEXT.length).toFixed(2),
  "adv/capH": +((x1 - x0 + 1) / TEXT.length / capH).toFixed(3),
  // app space
  "app capH": +(capH * 340 / 576).toFixed(2),
  "app width": +((x1 - x0 + 1) * 340 / 576).toFixed(1),
}, null, 2));
