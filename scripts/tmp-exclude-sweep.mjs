import { chromium } from "playwright";

const TARGET = 302.8;
const TEXT = "EXCLUDES FEES, SERVICES AND SPECIAL ORDER ITEMS";

const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 1400, height: 3400 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await p.getByRole("button", { name: /Lowe/i }).first().click();
await p.getByRole("button", { name: /Load sample/i }).click();
await p.waitForTimeout(800);

const results = [];
for (const em of [0.72, 0.76, 0.8, 0.82, 0.84, 0.86, 0.88, 0.9, 0.92, 0.94, 1]) {
  for (const ls of [0, -0.02, -0.04, -0.06]) {
    const w = await p.evaluate(
      ({ em, ls }) => {
        const el = document.querySelector(".lw-exclude");
        el.style.fontSize = `${em}em`;
        el.style.letterSpacing = `${ls}em`;
        const r = document.createRange();
        r.selectNodeContents(el);
        return +r.getClientRects()[0].width.toFixed(2);
      },
      { em, ls },
    );
    const err = Math.abs(w - TARGET);
    results.push({ em, ls, w, err: +err.toFixed(2) });
  }
}
await b.close();

results.sort((a, b) => a.err - b.err);
console.log("best:", results.slice(0, 8));
console.log("target", TARGET);