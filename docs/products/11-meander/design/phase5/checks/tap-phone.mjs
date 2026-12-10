// Phone tap areas (eval S4, F5): for each school on the phone globe, how far a tap can land from its dot (left+right,
// up+down) and still open it, mirroring the tap rule in spin-globe.tsx (onTap). Target: every dot at least 44 x 44.
// Usage: node tap-phone.mjs [http://localhost:3011]
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const b = await chromium.launch({ channel: "chrome" });
for (const field of ["philosophy", "music"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.addInitScript((f) => localStorage.setItem("11-meander:field", JSON.stringify(f)), field);
  const p = await ctx.newPage(); await p.goto((process.argv[2] ?? "http://localhost:3011") + "/"); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const g = document.querySelector(".phone .globe.spin"), R = g.getBoundingClientRect();
    const t = [...g.querySelectorAll("main > button.n")].filter((n) => getComputedStyle(n).visibility !== "hidden").map((n) => {
      const lb = n.querySelector(".lb.placed"); const lr = lb?.getBoundingClientRect();
      return { id: n.dataset.id, x: R.left + parseFloat(n.style.left), y: R.top + parseFloat(n.style.top), lb: lr ? { x: lr.left, y: lr.top, w: lr.width, h: lr.height } : null, op: +n.style.opacity };
    });
    const pick = (x, y) => { const live = t.map((s) => ({ s, d: Math.hypot(s.x - x, s.y - y) })).sort((a, b) => a.d - b.d); const dot = live[0]; const on = t.find((s) => s.lb && x >= s.lb.x - 4 && x <= s.lb.x + s.lb.w + 4 && y >= s.lb.y - 4 && y <= s.lb.y + s.lb.h + 4); return dot && dot.d <= 22 ? dot.s : on ? on : dot && dot.d <= 34 ? dot.s : null; };
    const ext = (s, dx, dy) => { let k = 0; while (k < 60 && pick(s.x + dx * (k + 1), s.y + dy * (k + 1)) === s) k++; return k; };
    return t.map((s) => ({ id: s.id, w: ext(s, 1, 0) + ext(s, -1, 0) + 1, h: ext(s, 0, 1) + ext(s, 0, -1) + 1, op: s.op })).sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h));
  });
  console.log(field, r.length, "dots; smallest:", r.slice(0, 6).map((x) => `${x.id} ${x.w}x${x.h} (op ${x.op})`).join("; "));
  await ctx.close();
}
await b.close();
