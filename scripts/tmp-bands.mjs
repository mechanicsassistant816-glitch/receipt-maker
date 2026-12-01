import sharp from "sharp";

const src = "scans/lowes-lubbock-live/scan.png";
const m = await sharp(src).metadata();
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;

const rowInk = [];
for (let y = 0; y < info.height; y++) {
  let c = 0;
  for (let x = 25; x < W - 25; x++) if (data[y * W + x] < 150) c++;
  rowInk.push(c);
}
const bands = [];
let s = -1;
for (let y = 0; y < info.height; y++) {
  const on = rowInk[y] >= 6;
  if (on && s < 0) s = y;
  if (!on && s >= 0) { bands.push([s, y - 1]); s = -1; }
}
if (s >= 0) bands.push([s, info.height - 1]);
// print first 40 bands with heights
console.log(bands.slice(0, 40).map(([a, b]) => `${a}-${b}(${b - a + 1})`).join("  "));
