import sharp from "sharp";

const src = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const ink = (x, y, t = 150) => data[y * W + x] < t;

// row ink profile, ignoring the outer quiet margins
const prof = [];
for (let y = 0; y < H; y++) {
  let c = 0;
  for (let x = 30; x < W - 30; x++) if (ink(x, y)) c++;
  prof.push(c);
}

// group into bands separated by >=3 blank rows
const bands = [];
let s = -1, blank = 0;
for (let y = 0; y < H; y++) {
  if (prof[y] >= 4) {
    if (s < 0) s = y;
    blank = 0;
  } else {
    if (s >= 0) {
      blank++;
      if (blank >= 3) { bands.push([s, y - blank]); s = -1; blank = 0; }
    }
  }
}
if (s >= 0) bands.push([s, H - 1]);

const good = bands.filter(([a, b]) => b - a >= 8);
console.log("lines:", good.length);
console.log("heights:", good.map(([a, b]) => b - a + 1).join(","));
const starts = good.map(([a]) => a);
const deltas = starts.slice(1).map((v, i) => v - starts[i]);
console.log("line pitches:", deltas.join(","));

// cap height: median height of bands that are uppercase-ish (no descenders)
const hs = good.map(([a, b]) => b - a + 1).sort((x, y) => x - y);
console.log("median band height:", hs[Math.floor(hs.length / 2)]);

// pitch via autocorrelation on a long line
const [ba, bb] = good.find(([a, b]) => b - a > 8 && a > 400) || good[0];
const cols = [];
for (let x = 0; x < W; x++) {
  let c = 0;
  for (let y = ba; y <= bb; y++) if (ink(x, y)) c++;
  cols.push(c);
}
let best = 0, bestScore = -1;
for (let p = 6; p < 20; p += 0.25) {
  let sc = 0;
  for (let x = 30; x < W - 30 - p * 2; x++) sc += cols[x] * cols[Math.round(x + p)];
  if (sc > bestScore) { bestScore = sc; best = p; }
}
console.log(`band y${ba}-${bb} autocorr pitch ≈ ${best.toFixed(2)} px (576-space)`);
