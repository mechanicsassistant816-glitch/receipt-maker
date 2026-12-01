import sharp from "sharp";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(700);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(100);
const shot = await p.locator("#receipt-paper").screenshot({ scale: "css" });
await b.close();

const ren = await sharp(shot).flatten({ background: "#fffdf6" }).resize(340).png().toBuffer();
const scan = await sharp("scans/lowes-lubbock-live/scan.png").resize(340).png().toBuffer();

const TOP = 560;
const H = 180;
const Z = 3;
const a = await sharp(scan).extract({ left: 0, top: TOP, width: 340, height: H }).resize({ width: 340 * Z, kernel: "lanczos3" }).png().toBuffer();
const c = await sharp(ren).extract({ left: 0, top: TOP, width: 340, height: H }).resize({ width: 340 * Z, kernel: "lanczos3" }).png().toBuffer();
await sharp({ create: { width: 340 * Z * 2 + 16, height: H * Z, channels: 3, background: "#e11" } })
  .composite([
    { input: a, left: 0, top: 0 },
    { input: c, left: 340 * Z + 16, top: 0 },
  ])
  .toFile("scans/_measure/exclude-sbs.png");
console.log("ok");
