import sharp from "sharp";

const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { data, info } = scan;
const Wd = info.width;

// # OF ITEMS PURCHASED line and the EXCLUDES line, in 576-space
function bandX(y0, y1) {
  let min = 1e9, max = -1;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < Wd; x++) {
      if (data[y * Wd + x] < 150) {
        if (x < min) min = x;
        if (x > max) max = x;
      }
    }
  }
  return [min, max];
}
console.log("scan rows 860-900", bandX(860, 900));
console.log("scan rows 900-935", bandX(900, 935));
console.log("scan rows 935-975", bandX(935, 975));
