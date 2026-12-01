import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const W = 576;

// Precise metrics of a clean, long body line in the scan (576-space)
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });

function rowInk(y, x0 = 26, x1 = 550, t = 110) {
  let c = 0;
  for (let x = x0; x < x1; x++) if (data[y * W + x] < t) c++;
  return c;
}
// print ink profile from 600..760 to find clean item lines
for (let y = 600; y < 780; y++) {
  const c = rowInk(y);
  if (c) process.stdout.write(`${y}:${c} `);
}
console.log();
