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
const info = await p.evaluate(() => {
  const els = [...document.querySelectorAll(".lw-exclude")];
  return els.map((e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return {
      text: e.textContent,
      top: Math.round(r.top),
      left: Math.round(r.left),
      w: Math.round(r.width),
      h: Math.round(r.height),
      fs: cs.fontSize,
      lh: cs.lineHeight,
      ws: cs.whiteSpace,
      lines: Math.round(r.height / parseFloat(cs.lineHeight)),
    };
  });
});
console.log(JSON.stringify(info, null, 2));
await b.close();
