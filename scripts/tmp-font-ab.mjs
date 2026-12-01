import sharp from "sharp";
import { chromium } from "playwright";

const SCAN = "scans/lowes-lubbock-live/scan.png";
const TARGET_W = 1400;

// Scan crop: a clean uppercase line with many distinct letters ("EXCLUDES FEES, ...")
const scanCrop = await sharp(SCAN)
  .removeAlpha()
  .extract({ left: 30, top: 884, width: 516, height: 46 })
  .resize({ width: TARGET_W, kernel: "lanczos3" })
  .png()
  .toBuffer();
const scanH = Math.round((46 / 516) * TARGET_W);

const candidates = [
  ["share-tech", '"Receipt Mono", "Share Tech Mono"'],
  ["ibm-plex", '"IBM Plex Mono"'],
  ["plex-tight", '"IBM Plex Mono"'],
  ["courier", '"Courier New"'],
];

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 4 });

const tiles = [];
for (const [name, fam] of candidates) {
  await p.goto("http://localhost:5173/");
  await p.getByRole("button", { name: "Lowe's", exact: true }).click();
  await p.getByRole("button", { name: "Load sample" }).click();
  await p.waitForTimeout(800);
  await p.evaluate((f) => {
    const i = document.querySelector(".reference-overlay");
    if (i) i.style.display = "none";
    const s = document.createElement("style");
    s.textContent = `.receipt, .receipt * { font-family: ${f} !important; }`;
    document.head.appendChild(s);
  }, fam);
  await p.waitForTimeout(300);

  const paper = await p.locator("#receipt-paper").boundingBox();
  const ex = await p.locator(".lw-exclude").first().boundingBox();
  const shot = await p.locator("#receipt-paper").screenshot({ scale: "device" });
  const k = (await sharp(shot).metadata()).width / paper.width;
  const left = Math.max(0, Math.round((ex.x - paper.x - 8) * k));
  const top = Math.max(0, Math.round((ex.y - paper.y - 6) * k));
  const w = Math.round((ex.width + 16) * k);
  const h = Math.round((ex.height + 12) * k);
  const buf = await sharp(shot)
    .extract({ left, top, width: w, height: h })
    .flatten({ background: "#fffdf6" })
    .resize({ width: TARGET_W, kernel: "lanczos3" })
    .png()
    .toBuffer();
  tiles.push([name, buf]);
}
await b.close();

const metas = [];
for (const [, buf] of tiles) metas.push((await sharp(buf).metadata()).height);

const H = scanH + metas.reduce((s, v) => s + v + 14, 0) + 14;
const comps = [{ input: scanCrop, left: 0, top: 0 }];
let y = scanH + 14;
for (const [, buf] of tiles) {
  comps.push({ input: buf, left: 0, top: y });
  y += (await sharp(buf).metadata()).height + 14;
}

await sharp({ create: { width: TARGET_W, height: H, channels: 3, background: "#e11" } })
  .composite(comps)
  .toFile("scans/_measure/font-ab.png");

console.log("order: SCAN,", tiles.map(([n]) => n).join(", "));
