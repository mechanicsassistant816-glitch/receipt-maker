import sharp from "sharp";

const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { data, info } = scan;
const W = info.width;

function segs(y0, y1, thresh = 150) {
  const cols = new Array(W).fill(0);
  for (let x = 0; x < W; x++)
    for (let y = y0; y < y1; y++) if (data[y * W + x] < thresh) cols[x]++;
  const out = [];
  let s = -1;
  for (let x = 0; x < W; x++) {
    if (cols[x] > 0 && s < 0) s = x;
    if (cols[x] === 0 && s >= 0) { out.push([s, x - 1]); s = -1; }
  }
  if (s >= 0) out.push([s, W - 1]);
  return out;
}

// find rows of text
const rowInk = [];
for (let y = 0; y < info.height; y++) {
  let c = 0;
  for (let x = 0; x < W; x++) if (data[y * W + x] < 150) c++;
  rowInk.push(c);
}
const bands = [];
let s = -1;
for (let y = 0; y < info.height; y++) {
  const on = rowInk[y] > 3;
  if (on && s < 0) s = y;
  if (!on && s >= 0) { bands.push([s, y - 1]); s = -1; }
}
console.log("text bands:", bands.length);

// A digit-heavy line gives clean pitch info. Look at each band's segment starts.
for (const [y0, y1] of bands.slice(0, 20)) {
  const sg = segs(y0, y1 + 1);
  if (sg.length < 6) continue;
  const starts = sg.map(([a]) => a);
  const d = [];
  for (let i = 1; i < starts.length; i++) d.push(starts[i] - starts[i - 1]);
  console.log(`y${y0}-${y1} segs=${sg.length} pitch=${d.slice(0, 20).join(",")}`);
}
