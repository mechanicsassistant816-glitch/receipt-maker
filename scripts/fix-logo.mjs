import sharp from "sharp";

const src = ".firecrawl/vhv-walmart.png";
const { data, info } = await sharp(src)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const w = info.width;
const h = info.height;
const paper = [255, 253, 246];

const dark = new Array(w).fill(0);
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    const L = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (L < 180) dark[x]++;
  }
}

const segs = [];
let inSeg = false;
let start = 0;
for (let x = 0; x < w; x++) {
  const on = dark[x] > 8;
  if (!inSeg && on) {
    inSeg = true;
    start = x;
  } else if (inSeg && !on) {
    segs.push([start, x - 1]);
    inSeg = false;
  }
}
console.log("segments", segs);

// Spark begins at the first segment after a gap >= 8 that ends past x=350
// Wordmark ends at the previous segment's end
let cutX = 422;
for (let i = 0; i < segs.length - 1; i++) {
  const gap = segs[i + 1][0] - segs[i][1];
  if (segs[i][1] > 350 && gap >= 8) {
    cutX = segs[i][1];
    console.log("spark after", segs[i], "gap", gap, "spark", segs[i + 1]);
    break;
  }
}

let minx = w;
let miny = h;
let maxx = 0;
let maxy = 0;
for (let y = 0; y < h; y++) {
  for (let x = 0; x <= cutX; x++) {
    const i = (y * w + x) * 3;
    const L = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (L < 210) {
      minx = Math.min(minx, x);
      maxx = Math.max(maxx, x);
      miny = Math.min(miny, y);
      maxy = Math.max(maxy, y);
    }
  }
}
console.log({ cutX, minx, miny, maxx, maxy });

const padX = 18;
const padY = 14;
const width = maxx - minx + 1;
const height = maxy - miny + 1;
const outW = width + padX * 2;
const outH = height + padY * 2;
const out = Buffer.alloc(outW * outH * 3);
for (let i = 0; i < out.length; i += 3) {
  out[i] = paper[0];
  out[i + 1] = paper[1];
  out[i + 2] = paper[2];
}

for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const si = ((miny + y) * w + (minx + x)) * 3;
    const L = (data[si] + data[si + 1] + data[si + 2]) / 3;
    // White/light -> paper, black -> black. No leftover white fringe.
    const coverage = Math.min(1, Math.max(0, (250 - L) / 250));
    const di = ((y + padY) * outW + (x + padX)) * 3;
    out[di] = Math.round(paper[0] * (1 - coverage));
    out[di + 1] = Math.round(paper[1] * (1 - coverage));
    out[di + 2] = Math.round(paper[2] * (1 - coverage));
  }
}

await sharp(out, { raw: { width: outW, height: outH, channels: 3 } })
  .png()
  .toFile("src/assets/walmart-lockup.png");

console.log("saved", outW, "x", outH);

// right edge ink check (t)
let right = 0;
for (let y = 0; y < outH; y++) {
  for (let dx = 0; dx < 20; dx++) {
    const x = outW - padX - 1 - dx;
    const i = (y * outW + x) * 3;
    if (out[i] < 50) right++;
  }
}
console.log("rightEdgeInk", right);
