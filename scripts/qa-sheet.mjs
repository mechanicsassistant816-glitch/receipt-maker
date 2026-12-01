/**
 * Sheet: scan | render | difference blend, at app width (340).
 * Usage: npm run dev → node scripts/qa-sheet.mjs [preset]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const preset = process.argv[2] || "lowes-lubbock-live";
const APP_W = 340;
const PRESETS = {
  "lowes-lubbock-live": {
    scan: "scans/lowes-lubbock-live/scan.png",
    tab: "Lowe's",
  },
};
const cfg = PRESETS[preset];

const scan = await sharp(path.join(root, cfg.scan))
  .resize(APP_W)
  .png()
  .toBuffer();

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1400, height: 2400 },
  deviceScaleFactor: 2,
});
await page.goto(process.env.RECEIPT_MAKER_DEV_URL || "http://localhost:5173/");
await page.getByRole("button", { name: cfg.tab, exact: true }).click();
await page.getByRole("button", { name: "Load sample" }).click();
await page.waitForTimeout(700);

// Hide overlay for a clean template capture.
await page.evaluate(() => {
  const cb = document.querySelector('input[type="checkbox"]');
});
const paper = page.locator("#receipt-paper");
const shot = await paper.screenshot({ scale: "css" });
await browser.close();

const render = await sharp(shot).resize(APP_W).png().toBuffer();
const renMeta = await sharp(render).metadata();
const scanMeta = await sharp(scan).metadata();
const H = Math.min(renMeta.height, scanMeta.height);

const s = await sharp(scan).extract({ left: 0, top: 0, width: APP_W, height: H }).raw().toBuffer();
const r = await sharp(render)
  .flatten({ background: "#fffdf6" })
  .extract({ left: 0, top: 0, width: APP_W, height: H })
  .removeAlpha()
  .raw()
  .toBuffer();

// difference blend (abs), inverted so identical ink = black
const diff = Buffer.alloc(APP_W * H * 3);
for (let i = 0; i < APP_W * H; i++) {
  for (let c = 0; c < 3; c++) {
    const a = s[i * 3 + c];
    const b = r[i * 3 + c];
    diff[i * 3 + c] = 255 - Math.abs(a - b);
  }
}

const gap = 12;
const W = APP_W * 3 + gap * 2;
const sheet = Buffer.alloc(W * H * 3, 255);
const paste = (buf, offX) => {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < APP_W; x++) {
      const src = (y * APP_W + x) * 3;
      const dst = (y * W + x + offX) * 3;
      sheet[dst] = buf[src];
      sheet[dst + 1] = buf[src + 1];
      sheet[dst + 2] = buf[src + 2];
    }
  }
};
paste(s, 0);
paste(r, APP_W + gap);
paste(diff, (APP_W + gap) * 2);

const out = path.join(root, "scans/_measure", `qa-sheet-${preset}.png`);
await sharp(sheet, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log("sheet:", out, `${W}x${H}`);
