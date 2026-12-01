import sharp from "sharp";

const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { data, info } = scan;
const W = info.width;
const ink = (x, y, t = 150) => data[y * W + x] < t;

// EXCLUDES line: find precise rows by requiring ink in the x>25 region and >=8 px
const rows = [];
for (let y = 870; y < 945; y++) {
  let c = 0;
  for (let x = 25; x < 560; x++) if (ink(x, y)) c++;
  rows.push([y, c]);
}
for (const [y, c] of rows) if (c > 0) console.log(y, c);
