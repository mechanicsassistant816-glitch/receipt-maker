import sharp from "sharp";

// The scan is a 3x nearest upscale of 192x646. Measure at native 192.
const { data, info } = await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha().resize({ width: 192, kernel: "nearest" }).raw()
  .toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const dark = (x, y, t = 170) => data[y * W + x] < t;

const rowInk = (y) => { let c = 0; for (let x = 6; x < W - 6; x++) if (dark(x, y)) c++; return c; };

// find contiguous line bands
const bands = [];
let s = -1;
for (let y = 0; y < H; y++) {
  if (rowInk(y) >= 2) { if (s < 0) s = y; }
  else if (s >= 0) { bands.push([s, y - 1]); s = -1; }
}
if (s >= 0) bands.push([s, H - 1]);

console.log("native bands:", bands.length);
for (const [a, b] of bands) {
  let x0 = W, x1 = -1;
  for (let x = 0; x < W; x++)
    for (let y = a; y <= b; y++) if (dark(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; break; }
  console.log(`  y${a}-${b} h${b - a + 1} x${x0}..${x1} w${x1 - x0 + 1}`);
}
