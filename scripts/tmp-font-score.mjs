import sharp from "sharp";
import { chromium } from "playwright";

const APP_W = 340;
const SCAN = "scans/lowes-lubbock-live/scan.png";

// ink mask from scan
const scan = await sharp(SCAN).resize(APP_W, undefined, { kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = scan.info.width, SH = scan.info.height;
const scanInk = new Uint8Array(SW * SH);
for (let i = 0; i < SW * SH; i++) scanInk[i] = scan.data[i] < 140 ? 1 : 0;

function inkCount(mask, w, h) { let c = 0; for (let i = 0; i < w * h; i++) c += mask[i]; return c; }

function score(renRaw, RW, RH, dy) {
  // compare only where both defined
  const H = Math.min(RH, SH - dy);
  let match = 0, a = 0, b = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < Math.min(RW, SW); x++) {
      const p = renRaw[y * RW + x] < 140 ? 1 : 0;
      const q = scanInk[(y + dy) * SW + x];
      if (p) a++;
      if (q) b++;
      if (p === q) match++;
    }
  }
  return { iou: match / (H * Math.min(RW, SW)), inkRen: a, inkScan: b };
}

const fonts = [
  ["current (Share Tech Mono 700)", null],
  ["Share Tech Mono 400", '"Share Tech Mono"'],
  ["IBM Plex Mono 700", '"IBM Plex Mono"'],
  ["IBM Plex Mono 400", '"IBM Plex Mono"'],
  ["Consolas", '"Consolas"'],
  ["Courier New", '"Courier New"'],
];

const b = await chromium.launch({ channel: "msedge" });
const results = [];
for (const [label, fam] of fonts) {
  const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });
  await p.goto("http://localhost:5173/");
  await p.getByRole("button", { name: "Lowe's", exact: true }).click();
  await p.getByRole("button", { name: "Load sample" }).click();
  await p.waitForTimeout(700);
  await p.evaluate((f) => {
    const i = document.querySelector(".reference-overlay");
    if (i) i.style.display = "none";
    if (f) {
      const s = document.createElement("style");
      s.textContent = `.receipt, .receipt * { font-family: ${f} !important; }`;
      document.head.appendChild(s);
    }
  }, fam);
  await p.waitForTimeout(300);
  const shot = await p.locator("#receipt-paper").screenshot({ scale: "css" });
  await p.close();
  const r = await sharp(shot).flatten({ background: "#fffdf6" }).resize(APP_W, undefined, { kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // best offset search
  let best = null;
  for (let dy = -20; dy <= 20; dy++) {
    const s = score(r.data, r.info.width, r.info.height, dy);
    if (!best || s.iou > best.iou) best = { ...s, dy };
  }
  results.push({ label, ...best, w: r.info.width, h: r.info.height });
  console.log(label.padEnd(32), "IoU", best.iou.toFixed(4), "dy", best.dy, "ink", best.inkRen, "vs", best.inkScan);
}
await b.close();
console.log("\nranked:");
[...results].sort((a, c) => c.iou - a.iou).forEach((r) => console.log(" ", r.iou.toFixed(4), r.label));
