import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const dark = (x, y, t = 165) => data[y * W + x] < t;

// EXCLUDES line occupies rows ~871..902 in 576-space (from profile)
const T = 871, B = 902;
let x0 = W, x1 = -1;
for (let x = 0; x < W; x++)
  for (let y = T; y <= B; y++)
    if (dark(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; break; }

// cap height from a capital-only run (no descenders in this string: , is below baseline)
// use rows where ink exists in the capital portion only (left 60% of span)
const capRight = x0 + Math.round((x1 - x0) * 0.55);
let cTop = B, cBot = T;
for (let y = 860; y < 915; y++)
  for (let x = x0; x < capRight; x++)
    if (dark(x, y)) { if (y < cTop) cTop = y; if (y > cBot) cBot = y; }

const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";
const span = x1 - x0 + 1;
const capH = cBot - cTop + 1;
const adv = span / TEXT.length;

console.log(JSON.stringify({
  span, x0, x1, capTop: cTop, capBot: cBot, capH,
  chars: TEXT.length,
  advance: +adv.toFixed(3),
  capH_native192: +(capH / 3).toFixed(2),
  advance_native192: +(adv / 3).toFixed(3),
  ratio_adv_over_cap: +(adv / capH).toFixed(3),
  textHeightPx_native: +(capH / 3).toFixed(1),
}, null, 2));

// Also: what font-size would the app need? App is 340 wide from 576 → scale 0.5903
const appScale = 340 / 576;
console.log("\nApp space (340px):");
console.log("  advance:", (adv * appScale).toFixed(3), " capH:", (capH * appScale).toFixed(2));
