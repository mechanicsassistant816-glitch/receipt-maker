import { chromium } from "playwright";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await p.waitForTimeout(800);
await p.getByRole("button", { name: /Lowe/i }).first().click();
await p.waitForTimeout(400);
await p.getByRole("button", { name: /Load sample/i }).click();
await p.waitForTimeout(900);

const info = await p.evaluate(() => {
  const el = document.querySelector(".lw-exclude");
  if (!el) return { error: "not found" };
  const r = document.createRange();
  r.selectNodeContents(el);
  const rects = [...r.getClientRects()].map((x) => ({ w: +x.width.toFixed(2), h: +x.height.toFixed(2) }));
  const cs = getComputedStyle(el);
  return {
    text: el.textContent,
    textRectWidth: rects[0]?.w,
    textRectHeight: rects[0]?.h,
    fontSize: cs.fontSize,
    letterSpacing: cs.letterSpacing,
    lineHeight: cs.lineHeight,
    family: cs.fontFamily,
  };
});
await b.close();
console.log(JSON.stringify(info, null, 2));
if (info.textRectWidth) {
  console.log("advance (app px):", (info.textRectWidth / 47).toFixed(3));
  console.log("scan target width 302.8 -> advance", (302.8 / 47).toFixed(3));
  console.log("overshoot of render vs scan:", ((info.textRectWidth / 302.8 - 1) * 100).toFixed(1) + "%");
}
