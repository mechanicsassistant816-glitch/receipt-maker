import sharp from "sharp";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 4 });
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

// logo band only
const TOP = 0;
const H = 130;
const Z = 5;
const a = await sharp(scan).extract({ left: 0, top: TOP, width: 340, height: H }).resize({ width: 340 * Z, kernel: "lanczos3" }).png().toBuffer();
const c = await sharp(ren).extract({ left: 0, top: TOP, width: 340, height: H }).resize({ width: 340 * Z, kernel: "lanczos3" }).png().toBuffer();
await sharp({ create: { width: 340 * Z, height: H * Z * 2 + 12, channels: 3, background: "#e11" } })
  .composite([
    { input: a, left: 0, top: 0 },
    { input: c, left: 0, top: H * Z + 12 },
  ])
  .toFile("scans/_measure/logo-stack2.png");
console.log("ok");
