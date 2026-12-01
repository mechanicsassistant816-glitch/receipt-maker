import sharp from "sharp";
import { chromium } from "playwright";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const TARGET_W = 1400;
const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";

// scan: generous crop around the exclude line
const TOP = 878;
const HH = 56;
const scanCrop = await sharp(SCAN)
  .removeAlpha()
  .extract({ left: 24, top: TOP, width: 528, height: HH })
  .resize({ width: TARGET_W, kernel: "lanczos3" })
  .png()
  .toBuffer();
const scanH = Math.round((HH / 528) * TARGET_W);

const fonts = [
  ["Share Tech Mono", "share-tech"],
  ["IBM Plex Mono", "ibm-plex"],
  ["Courier New", "courier"],
  ["Consolas", "consolas"],
];

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 3 });
await p.goto("http://localhost:5173/");
await p.waitForTimeout(600);

await p.evaluate(
  ({ text, fonts }) => {
    document.body.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.style.cssText = "background:#fffdf6;padding:0;margin:0;width:1500px";
    for (const [fam, id] of fonts) {
      const d = document.createElement("div");
      d.id = id;
      d.textContent = text;
      d.style.cssText = `font-family:${JSON.stringify(fam)};font-size:28px;line-height:40px;white-space:nowrap;padding:6px 0;color:#000;background:#fffdf6`;
      wrap.appendChild(d);
    }
    document.body.appendChild(wrap);
  },
  { text: TEXT, fonts },
);
await p.waitForTimeout(400);

const tiles = [];
for (const [, id] of fonts) {
  const el = p.locator(`#${id}`);
  const box = await el.boundingBox();
  const shot = await el.screenshot({ scale: "device" });
  const m = await sharp(shot).metadata();
  // trim to ink box then scale to TARGET_W
  const { data, info } = await sharp(shot).flatten({ background: "#fffdf6" }).raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, x1 = -1, y0 = info.height, y1 = -1;
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[(y * info.width + x) * 3] < 120) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  if (x1 < 0) continue;
  const pad = 8;
  const buf = await sharp(shot)
    .flatten({ background: "#fffdf6" })
    .extract({ left: Math.max(0, x0 - pad), top: Math.max(0, y0 - pad), width: Math.min(info.width - Math.max(0, x0 - pad), x1 - x0 + pad * 2), height: Math.min(info.height - Math.max(0, y0 - pad), y1 - y0 + pad * 2) })
    .resize({ width: TARGET_W, kernel: "lanczos3" })
    .png()
    .toBuffer();
  tiles.push([id, buf, box]);
}
await b.close();

const heights = [];
for (const [, buf] of tiles) heights.push((await sharp(buf).metadata()).height);

const totalH = scanH + heights.reduce((s, v) => s + v + 16, 0) + 16;
const comps = [{ input: scanCrop, left: 0, top: 0 }];
let y = scanH + 16;
for (let i = 0; i < tiles.length; i++) {
  comps.push({ input: tiles[i][1], left: 0, top: y });
  y += heights[i] + 16;
}
await sharp({ create: { width: TARGET_W, height: totalH, channels: 3, background: "#e11" } })
  .composite(comps)
  .toFile("scans/_measure/font-spec.png");

console.log("order: SCAN,", tiles.map(([n]) => n).join(", "));
