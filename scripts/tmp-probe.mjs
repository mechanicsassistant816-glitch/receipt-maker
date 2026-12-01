import sharp from "sharp";

const W = 576;
const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().png().toBuffer();

// find the "# OF ITEMS PURCHASED" band by scanning rows for ink
const { data, info } = await sharp(scan).raw().toBuffer({ resolveWithObject: true });
const H = info.height;
const Wd = info.width;
const rowInk = [];
for (let y = 0; y < H; y++) {
  let c = 0;
  for (let x = 0; x < Wd; x++) if (data[y * Wd + x] < 160) c++;
  rowInk.push(c);
}
let start = -1;
for (let y = 780; y < 1000; y++) {
  if (rowInk[y] > 40) { start = y; break; }
}
console.log("first ink row after 780:", start);
for (let y = 760; y < 1010; y++) {
  if (rowInk[y] > 5) console.log(y, rowInk[y]);
}
