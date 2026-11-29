// Rim check (canvas comment 3): every name on the spin globe inside its circle. Counts labels with any corner past the rim.
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome" });
const rim = (p) => p.evaluate(() => {
  const g = document.querySelector(".desk .globe.spin"); const r0 = g.getBoundingClientRect();
  const k = r0.width / 1440, cx = +g.dataset.gx, cy = +g.dataset.gy, R = +g.dataset.gr;
  const els = [...g.querySelectorAll(".lb.placed, .region")].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e).opacity > 0.05);
  const out = [];
  for (const e of els) {
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    const pts = [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].map(([x, y]) => Math.hypot((x - r0.left) / k - cx, (y - r0.top) / k - cy) - R);
    const worst = Math.max(...pts); if (worst > 0) out.push({ t: e.textContent.trim().slice(0, 30), px: Math.round(worst) });
  }
  return { labels: els.length, past: out };
});
const turnTo = async (p, id) => { const sel = `.desk .globe.spin button.n[data-id="${id}"]`; for (let i = 0; i < 26 && !(await p.locator(sel).count()); i++) { await p.focus(".desk .globe.spin"); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(280); } return sel; };
const res = {};
const views = [["music", null, null], ["philosophy", null, null], ["music", "house-music", null], ["music", "techno", null], ["philosophy", "analytic", null], ["philosophy", "existentialism", null], ["philosophy", "pragmatism", null], ["music", null, "techno"], ["philosophy", null, "pragmatism"], ["music", "spun", null], ["philosophy", "spun", null]];
for (const [field, open, hover] of views) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(([f]) => { localStorage.setItem("11-meander:field", JSON.stringify(f)); localStorage.setItem("11-meander:globe-proto", JSON.stringify("a4")); }, [field]);
  const p = await ctx.newPage(); await p.goto(`${BASE}/?globe=a4`); await p.waitForTimeout(1500);
  let name = `${field}-overview`;
  if (open === "spun") { await p.focus(".desk .globe.spin"); for (let i = 0; i < 6; i++) { await p.keyboard.press("ArrowRight"); await p.waitForTimeout(280); } await p.waitForTimeout(500); await p.mouse.move(1430, 890); name = `${field}-spun`; }
  else if (open) { const sel = await turnTo(p, open); await p.locator(sel).first().dispatchEvent("click"); await p.waitForTimeout(1600); await p.mouse.move(1430, 890); name = `${field}-open-${open}`; }
  if (hover) { const sel = await turnTo(p, hover); const bb = await p.locator(sel + " .dot").first().boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(500); name = `${field}-hover-${hover}`; }
  res[name] = await rim(p);
  await p.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
}
await b.close();
for (const [k, v] of Object.entries(res)) console.log(k.padEnd(32), `${v.past.length}/${v.labels} past the rim`, v.past.map((x) => `${x.t} +${x.px}px`).join("; "));
