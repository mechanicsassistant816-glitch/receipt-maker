import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const dark = (x, y, t = 165) => data[y * W + x] < t;

// ink per row, collapsed over 3-row groups (scan is a 3x vertical nearest upscale)
const groups = [];
for (let y = 0; y < H; y += 3) {
  let c = 0;
  for (let yy = y; yy < Math.min(y + 3, H); yy++)
    for (let x = 25; x < W - 25; x++) if (dark(x, yy)) c++;
  groups.push({ y, c });
}

// band = consecutive groups with c>0
const bands = [];
let s = -1;
for (let i = 0; i < groups.length; i++) {
  if (groups[i].c > 0) { if (s < 0) s = i; }
  else if (s >= 0) { bands.push([groups[s].y, groups[i - 1].y + 2]); s = -1; }
}
if (s >= 0) bands.push([groups[s].y, H - 1]);

console.log("bands:", bands.length);
// print bands in the items region
const items = bands.filter(([a, b]) => a > 380 && a < 700);
for (const [a, b] of items) {
  let x0 = W, x1 = -1;
  for (let x = 0; x < W; x++)
    for (let y = a; y <= b; y++) if (dark(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; break; }
  console.log(`band y${a}-${b} h${b - a + 1} x${x0}..${x1} w${x1 - x0 + 1}`);
}
