import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;

function inkCount(y, x0 = 28, x1 = W - 28, t = 165) {
  let c = 0;
  for (let x = x0; x < x1; x++) if (data[y * W + x] < t) c++;
  return c;
}

// print rows 860..950
for (let y = 858; y < 952; y++) console.log(y, inkCount(y));
