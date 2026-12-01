import sharp from "sharp";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(800);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);
const shot = await p.locator("#receipt-paper").screenshot({ scale: "device" });
await b.close();

const ren576 = await sharp(shot).flatten({ background: "#fffdf6" }).resize(576).png().toBuffer();
const scan576 = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().resize(576).png().toBuffer();

// The store/address block — same content both sides
const bands = [
  ["sbs-store", 100, 120],
  ["sbs-items", 470, 160],
  ["sbs-tot", 640, 130],
  ["sbs-excl", 840, 120],
];

for (const [name, top, h] of bands) {
  const Z = 3;
  const a = await sharp(scan576).extract({ left: 0, top, width: 576, height: h }).resize({ width: 576 * Z, kernel: "nearest" }).png().toBuffer();
  const c = await sharp(ren576).extract({ left: 0, top, width: 576, height: h }).resize({ width: 576 * Z, kernel: "nearest" }).png().toBuffer();
  await sharp({ create: { width: 576 * Z, height: h * Z * 2 + 12, channels: 3, background: "#c00" } })
    .composite([{ input: a, left: 0, top: 0 }, { input: c, left: 0, top: h * Z + 12 }])
    .toFile(`scans/_measure/${name}.png`);
}
console.log("ok");
