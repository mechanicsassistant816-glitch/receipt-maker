import sharp from "sharp";

const src = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const ink = (x, y, t = 150) => data[y * W + x] < t;

// strict line bands: require >=8 ink px on a row
const prof = [];
for (let y = 0; y < H; y++) {
  let c = 0;
  for (let x = 28; x < W - 28; x++) if (ink(x, y)) c++;
  prof.push(c);
}
const bands = [];
let s = -1, blank = 0;
for (let y = 0; y < H; y++) {
  if (prof[y] >= 8) { if (s < 0) s = y; blank = 0; }
  else if (s >= 0) { blank++; if (blank >= 2) { bands.push([s, y - blank]); s = -1; blank = 0; } }
}
if (s >= 0) bands.push([s, H - 1]);
const text = bands.filter(([a, b]) => b - a >= 7);
console.log("text lines:", text.length);
console.log(text.map(([a, b]) => `${a}-${b}(${b - a + 1})`).join(" "));

// pick the item-name lines around 470-620
for (const [a, b] of text) {
  if (a < 420 || a > 640) continue;
  // x extent
  let x0 = 1e9, x1 = -1;
  for (let x = 0; x < W; x++) {
    let c = 0;
    for (let y = a; y <= b; y++) if (ink(x, y)) c++;
    if (c > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  }
  console.log(`line y${a}-${b} h${b - a + 1} x${x0}..${x1} w${x1 - x0 + 1}`);
}
