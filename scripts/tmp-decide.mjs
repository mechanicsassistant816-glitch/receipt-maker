import sharp from "sharp";
import { chromium } from "playwright";

const S = 576; // compare in 576-space

function metrics(raw, W, H, y0, y1, x0, x1, t = 165) {
  let top = 1e9, bot = -1, left = W, right = -1, ink = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      if (raw[y * W + x] < t) {
        ink++;
        if (y < top) top = y; if (y > bot) bot = y;
        if (x < left) left = x; if (x > right) right = x;
      }
  return { top, bot, capH: bot - top + 1, left, right, w: right - left + 1, ink };
}

// ---------- scan ----------
const scan = await sharp("scans/lowes-lubbock-live/scan.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
// exclude line ~y1123 band
const scanM = metrics(scan.data, scan.info.width, scan.info.height, 1105, 1140, 20, 560);

// ---------- render ----------
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 4 });
await p.goto("http://localhost:5173/");
await p.getByRole("button", { name: "Lowe's", exact: true }).click();
await p.getByRole("button", { name: "Load sample" }).click();
await p.waitForTimeout(900);
await p.evaluate(() => {
  const i = document.querySelector(".reference-overlay");
  if (i) i.style.display = "none";
});
await p.waitForTimeout(200);

const paper = await p.locator("#receipt-paper").boundingBox();
const ex = await p.locator(".lw-exclude").first().boundingBox();
const shot = await p.locator("#receipt-paper").screenshot({ scale: "device" });
await b.close();

const ren576 = await sharp(shot).flatten({ background: "#fffdf6" }).resize(S).raw().toBuffer({ resolveWithObject: true });
const k = S / paper.width; // css -> 576
const ey0 = Math.round((ex.y - paper.y) * k) - 12;
const ey1 = Math.round((ex.y - paper.y + ex.height) * k) + 12;
const renM = metrics(ren576.data, ren576.info.width, ren576.info.height, Math.max(0, ey0), ey1, 10, 566);

const line = (n, m) => `${n}: capH ${m.capH}  width ${m.w}  left ${m.left}  ink ${m.ink}`;
console.log(line("SCAN  ", scanM));
console.log(line("RENDER", renM));
console.log("");
console.log(`capH ratio render/scan = ${(renM.capH / scanM.capH).toFixed(3)}`);
console.log(`width ratio render/scan = ${(renM.w / scanM.w).toFixed(3)}`);
console.log(`ink ratio render/scan   = ${(renM.ink / scanM.ink).toFixed(3)}`);
console.log("");
console.log(`scan adv/cap = ${(scanM.w / 47 / scanM.capH).toFixed(3)}`);
console.log(`ren  adv/cap = ${(renM.w / 47 / renM.capH).toFixed(3)}`);
