import sharp from "sharp";

const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { data, info } = scan;
const Wd = info.width;
let min = 1e9, max = -1;
for (let y = 895; y < 930; y++) {
  for (let x = 0; x < Wd; x++) {
    if (data[y * Wd + x] < 150) { if (x < min) min = x; if (x > max) max = x; }
  }
}
console.log("EXCLUDES line x extent (576 space):", min, max, "width", max - min);
console.log("app-space:", (min / 576 * 340).toFixed(1), (max / 576 * 340).toFixed(1));
