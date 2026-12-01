import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const dark = (x, y, t = 165) => data[y * W + x] < t;

// Search all lines in 1000..1200 for the one whose width/char ratio implies 47 chars
function lineMetrics(y0, y1) {
  let x0 = W, x1 = -1, yT = 1e9, yB = -1, ink = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = 0; x < W; x++)
      if (dark(x, y)) {
        ink++;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < yT) yT = y; if (y > yB) yB = y;
      }
  return { x0, x1, w: x1 - x0 + 1, yT, yB, h: yB - yT + 1, ink };
}

for (let y = 1060; y < 1120; y += 5) {
  const m = lineMetrics(y, y + 32);
  console.log(`y${y}`, JSON.stringify(m), "adv/47 =", (m.w / 47).toFixed(2));
}
