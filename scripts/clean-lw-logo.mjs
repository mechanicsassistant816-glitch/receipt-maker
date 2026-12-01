/**
 * Binarize uploaded Lowe's logo onto pure #fff, trim crop, save PNG.
 */
import path from "node:path";
import sharp from "sharp";

const src = path.resolve("src/assets/lw-logo-house.png");
const tmp = path.resolve("src/assets/lw-logo-house.tmp.png");
const { data, info } = await sharp(src)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const out = Buffer.from(data);
for (let i = 0; i < out.length; i += info.channels) {
  const r = out[i];
  const g = out[i + 1];
  const b = out[i + 2];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum < 100) {
    out[i] = 0;
    out[i + 1] = 0;
    out[i + 2] = 0;
    out[i + 3] = 255;
  } else {
    out[i] = 253;
    out[i + 1] = 253;
    out[i + 2] = 246;
    out[i + 3] = 255;
  }
}

let w = info.width;
let h = info.height;
let minX = w;
let minY = h;
let maxX = 0;
let maxY = 0;
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (out[i] < 32) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}
const pad = 2;
minX = Math.max(0, minX - pad);
minY = Math.max(0, minY - pad);
maxX = Math.min(w - 1, maxX + pad);
maxY = Math.min(h - 1, maxY + pad);
const cropW = maxX - minX + 1;
const cropH = maxY - minY + 1;

await sharp(out, {
  raw: { width: info.width, height: info.height, channels: 4 },
})
  .extract({ left: minX, top: minY, width: cropW, height: cropH })
  .extend({
    top: 12,
    bottom: 8,
    left: 12,
    right: 12,
    background: "#fffdf6",
  })
  .png({ compressionLevel: 9 })
  .toFile(tmp);

const fs = await import("node:fs");
fs.renameSync(tmp, src);

const meta = await sharp(src).metadata();
console.log("wrote", src, meta.width, "x", meta.height, meta.format);