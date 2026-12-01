import sharp from "sharp";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const { data, info } = await sharp(SCAN).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const dark = (x, y, t = 165) => data[y * W + x] < t;

// Find the "EXCLUDES FEES..." line: it's the only ~47-char line.
// Walk candidate 30px line slots and report ink extent per slot.
const slots = [];
for (let y = 0; y + 30 <= H; y += 15) {
  let ink = 0, x0 = W, x1 = -1, y0 = 1e9, y1 = -1;
  for (let yy = y; yy < y + 30; yy++)
    for (let x = 20; x < W - 20; x++)
      if (dark(x, yy)) {
        ink++;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
      }
  if (ink > 500) slots.push({ y, ink, w: x1 - x0 + 1, h: y1 - y0 + 1, x0, x1 });
}

// dedupe overlapping windows, keep local maxima
slots.sort((a, b) => b.ink - a.ink);
const picked = [];
for (const s of slots) {
  if (picked.every((p) => Math.abs(p.y - s.y) >= 20)) picked.push(s);
}
picked.sort((a, b) => a.y - b.y);
for (const s of picked) console.log(`y${s.y} ink${s.ink} w${s.w} h${s.h} x${s.x0}..${s.x1}`);
