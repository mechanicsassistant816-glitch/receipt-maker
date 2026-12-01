import sharp from "sharp";

// work at native resolution (scan is a 3x nearest upscale of 192px)
const { data, info } = await sharp("scans/lowes-lubbock-live/scan.png")
  .removeAlpha()
  .resize({ width: 192, kernel: "nearest" })
  .raw()
  .toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const dark = (x, y, t = 165) => data[y * W + x] < t;

const rows = [];
for (let y = 0; y < H; y++) {
  let c = 0;
  for (let x = 10; x < W - 10; x++) if (dark(x, y)) c++;
  rows.push(c);
}
const lines = [];
let s = -1;
for (let y = 0; y < H; y++) {
  if (rows[y] > 0) { if (s < 0) s = y; }
  else if (s >= 0) { lines.push([s, y - 1]); s = -1; }
}
if (s >= 0) lines.push([s, H - 1]);
console.log("native lines:", lines.length);
const hist = {};
for (const [a, b] of lines) { const h = b - a + 1; hist[h] = (hist[h] || 0) + 1; }
console.log("heights:", JSON.stringify(hist));
console.log("line list:", lines.map(([a, b]) => `${a}-${b}(${b - a + 1})`).join(" "));
