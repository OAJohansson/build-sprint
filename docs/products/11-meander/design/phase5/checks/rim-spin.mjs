// Label check (eval S2, canvas comment 3) on the laptop spin globe, 1440 × 900. For each view it counts, among the
// visible names (`.lb.placed`) and group names (`.region`):
//   rim      a label with any corner past the globe's rim (data-gx/gy/gr on .globe.spin)
//   overlap  two labels whose boxes overlap
//   dot      a label over another school's dot
//   ui       a label over the title, the card, the header or the groups list
// Views per field: the overview, 8 rotations (yaw in 42° steps, every other one tilted 28°), two open schools and
// one hover. Turns run with reduced motion, so each lands at once.
// Usage: node rim-spin.mjs http://localhost:3011 <folder for screenshots>
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome" });

const check = (p) => p.evaluate(() => {
  const g = document.querySelector(".desk .globe.spin"), r0 = g.getBoundingClientRect();
  const k = r0.width / 1440, cx = +g.dataset.gx, cy = +g.dataset.gy, R = +g.dataset.gr;
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: (r.left - r0.left) / k, y: (r.top - r0.top) / k, w: r.width / k, h: r.height / k }; };
  const seen = (e) => e.offsetParent && getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e.closest(".n, .region") ?? e).opacity > 0.05;
  const over = (a, c, pad = 0) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > pad && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > pad;
  const name = (e) => e.textContent.trim().slice(0, 28);
  const labels = [...g.querySelectorAll(".lb.placed, .region")].filter(seen).map((e) => ({ e, b: box(e), own: e.closest(".n") }));
  const rim = [], overlap = [], dot = [], ui = [];
  for (const l of labels) {
    const worst = Math.max(...[[l.b.x, l.b.y], [l.b.x + l.b.w, l.b.y], [l.b.x, l.b.y + l.b.h], [l.b.x + l.b.w, l.b.y + l.b.h]].map(([x, y]) => Math.hypot(x - cx, y - cy) - R));
    if (worst > 0) rim.push(`${name(l.e)} +${Math.round(worst)}px`);
  }
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (over(labels[i].b, labels[j].b, 0.5)) overlap.push(`${name(labels[i].e)} / ${name(labels[j].e)}`);
  const dots = [...g.querySelectorAll(".n .dot")].filter(seen).map((e) => ({ own: e.closest(".n"), b: box(e) }));
  for (const l of labels) for (const d of dots) if (d.own !== l.own && over(l.b, d.b, 0.5)) dot.push(`${name(l.e)} over ${d.own.dataset.id ?? "rim dot"}`);
  const stage = document.querySelector(".desk .stage");
  const fixed = [...stage.querySelectorAll(".title .here, .title h1, .title p, .card, header .mbtn, header .wm, header .fcur, header .menu, .gindex .gt, .gindex li")].filter((e) => e.offsetParent).map((e) => ({ e, b: box(e) }));
  for (const l of labels) for (const f of fixed) if (over(l.b, f.b, 0.5)) ui.push(`${name(l.e)} over ${f.e.className || f.e.tagName.toLowerCase()}`);
  return { labels: labels.length, rim, overlap, dot, ui };
});

const press = async (p, key, n) => { for (let i = 0; i < n; i++) { await p.keyboard.press(key); await p.waitForTimeout(60); } };
const turnTo = async (p, id) => {
  const sel = `.desk .globe.spin button.n[data-id="${id}"]`;
  for (let i = 0; i < 26 && !(await p.locator(sel).count()); i++) { await p.focus(".desk .globe.spin"); await press(p, "ArrowRight", 1); }
  return sel;
};

const views = [];
for (const field of ["music", "philosophy"]) {
  views.push({ field, name: `${field}-overview` });
  for (let i = 1; i <= 8; i++) views.push({ field, name: `${field}-spin-${i}`, yaw: 3 * i, tilt: i % 2 ? 0 : 2 });
}
views.push({ field: "music", name: "music-open-house-music", open: "house-music" }, { field: "music", name: "music-open-techno", open: "techno" });
views.push({ field: "philosophy", name: "philosophy-open-analytic", open: "analytic" }, { field: "philosophy", name: "philosophy-open-existentialism", open: "existentialism" });
views.push({ field: "music", name: "music-hover-techno", hover: "techno" }, { field: "philosophy", name: "philosophy-hover-pragmatism", hover: "pragmatism" });

const res = {};
for (const v of views) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((f) => localStorage.setItem("11-meander:field", JSON.stringify(f)), v.field);
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForSelector(".desk .globe.spin .lb.placed");
  await p.waitForTimeout(800);
  if (v.yaw) { await p.focus(".desk .globe.spin"); await press(p, "ArrowRight", v.yaw); await press(p, "ArrowDown", v.tilt); await p.waitForTimeout(300); }
  if (v.open) { const sel = await turnTo(p, v.open); await p.locator(sel).first().dispatchEvent("click"); await p.waitForTimeout(900); }
  if (v.hover) { const sel = await turnTo(p, v.hover); const bb = await p.locator(sel + " .dot").first().boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(400); }
  else await p.mouse.move(1430, 890);
  res[v.name] = await check(p);
  if (OUT) await p.screenshot({ path: `${OUT}/${v.name}.png` });
  await ctx.close();
}
await b.close();

console.log("| View | Labels | Past rim | Overlaps | Over dots | Over title/card/UI |");
console.log("| --- | --- | --- | --- | --- | --- |");
let total = 0;
for (const [k, r] of Object.entries(res)) {
  total += r.rim.length + r.overlap.length + r.dot.length + r.ui.length;
  console.log(`| ${k} | ${r.labels} | ${r.rim.length} | ${r.overlap.length} | ${r.dot.length} | ${r.ui.length} |`);
}
console.log(`\nProblems: ${total}`);
for (const [k, r] of Object.entries(res)) for (const kind of ["rim", "overlap", "dot", "ui"]) for (const x of r[kind]) console.log(`  ${k} ${kind}: ${x}`);
