import sharp from "sharp";
import { chromium } from "playwright";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";

// Known line position in 576-space: y 871..902, x 38..563
const L = 26, T = 862, Wd = 534, Ht = 46;
const Z = 3;
const scanCrop = await sharp(SCAN)
  .removeAlpha()
  .extract({ left: L, top: T, width: Wd, height: Ht })
  .resize({ width: Wd * Z, kernel: "nearest" })
  .png()
  .toBuffer();
const scanW = Wd * Z, scanH = Ht * Z;

const fonts = [
  ["Share Tech Mono", "Share Tech Mono"],
  ["IBM Plex Mono", "IBM Plex Mono"],
  ["Courier New", "Courier New"],
  ["Consolas", "Consolas"],
  ["Roboto Mono", "Roboto Mono"],
];

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 2000, height: 900 }, deviceScaleFactor: 3 });
await p.goto("http://localhost:5173/");
await p.waitForTimeout(1200);

await p.evaluate(
  ({ text, fonts }) => {
    document.body.innerHTML = "";
    document.body.style.margin = "0";
    const wrap = document.createElement("div");
    wrap.style.cssText = "background:#fffdf6;margin:0;padding:0;width:1800px";
    fonts.forEach(([fam], i) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:10px;background:#fffdf6";

      const lab = document.createElement("div");
      lab.textContent = fam;
      lab.style.cssText = 'font-family:"Source Sans 3",system-ui;font-size:26px;width:300px;color:#111;flex:none';

      const t = document.createElement("div");
      t.id = `t${i}`;
      t.textContent = text;
      // size chosen so the string is 526/576 of 1600 = ~1461px wide
      t.style.cssText = `font-family:${JSON.stringify(fam)};font-size:46px;line-height:58px;white-space:nowrap;color:#000`;

      row.appendChild(lab);
      row.appendChild(t);
      wrap.appendChild(row);
    });
    document.body.appendChild(wrap);
  },
  { text: TEXT, fonts },
);
await p.waitForTimeout(600);

const tiles = [];
for (let i = 0; i < fonts.length; i++) {
  const el = p.locator(`#t${i}`);
  const shot = await el.screenshot({ scale: "device" });
  const { data, info } = await sharp(shot).flatten({ background: "#fffdf6" }).raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, x1 = -1, y0 = info.height, y1 = -1;
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[(y * info.width + x) * 3] < 120) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  const pad = 10;
  const left = Math.max(0, x0 - pad), top = Math.max(0, y0 - pad);
  const buf = await sharp(shot)
    .flatten({ background: "#fffdf6" })
    .extract({
      left, top,
      width: Math.min(info.width - left, x1 - x0 + pad * 2),
      height: Math.min(info.height - top, y1 - y0 + pad * 2),
    })
    .resize({ width: scanW, kernel: "lanczos3" })
    .png()
    .toBuffer();
  tiles.push([fonts[i][0], buf]);
}
await b.close();

const hs = [];
for (const [, buf] of tiles) hs.push((await sharp(buf).metadata()).height);
const totalH = scanH + hs.reduce((s, v) => s + v + 12, 0) + 12;
const comps = [{ input: scanCrop, left: 0, top: 0 }];
let y = scanH + 12;
for (let i = 0; i < tiles.length; i++) {
  comps.push({ input: tiles[i][1], left: 0, top: y });
  y += hs[i] + 12;
}
await sharp({ create: { width: scanW, height: totalH, channels: 3, background: "#d00" } })
  .composite(comps)
  .toFile("scans/_measure/font-final.png");

console.log("stack order: SCAN,", tiles.map(([n]) => n).join(", "));
console.log("scanW", scanW, "totalH", totalH);
