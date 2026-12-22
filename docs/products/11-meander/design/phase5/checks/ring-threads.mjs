// Ring legibility check (slice 2 critic gap 1, user test F5) on the laptop, 1440 × 900: opens every music genre (from
// the Genre groups list) and, in its pull-in ring, counts:
//   crossed  a thread (any drawn path) that runs visibly through a ring name's box (points under a knockout rect of
//            the path's own mask don't count: the name knocks the thread out there)
//   far      a ring name more than 24 px from its own dot
//   inner    a ring name on the inner side of its dot (towards the title) instead of the outer side
//   tight    two ring names less than 6 px apart side by side or 8 px above each other (a relation word between two
//            names reads as either's)
// It also lists how many points of the ring's own threads a knockout hides ("knocked"), so the layout's own clearance
// shows (resting threads always stop short of names).
// Usage: node ring-threads.mjs http://localhost:3011 [folder for screenshots] ; ONLY=jazz,house-music to pick genres
import fs from "node:fs";
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const SCHOOLS = JSON.parse(fs.readFileSync(new URL("../../../../../../apps/11-meander/src/content/music/schools.json", import.meta.url), "utf8")).schools;
const ids = SCHOOLS.filter((s) => !process.env.ONLY || process.env.ONLY.split(",").includes(s.id));
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
await ctx.addInitScript(() => localStorage.setItem("11-meander:field", JSON.stringify("music")));
const res = {};
for (const s of ids) {
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForSelector(".desk .globe.spin .lb.placed");
  await p.waitForTimeout(500);
  await p.locator(`.desk .gindex .gh[data-group="${s.family}"]`).dispatchEvent("click"); await p.waitForTimeout(300);
  await p.locator(".desk .gindex .gl button", { hasText: s.name.replace(/\s*\(.*\)$/, "") }).first().dispatchEvent("click");
  await p.mouse.move(1430, 890);
  await p.waitForTimeout(900);
  res[s.id] = await p.evaluate(() => {
    const g = document.querySelector(".desk .globe.spin"), r0 = g.getBoundingClientRect();
    const cx = +g.dataset.gx, cy = +g.dataset.gy;
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height }; };
    const inB = (q, bx, pad = 0) => q.x > bx.x - pad && q.x < bx.x + bx.w + pad && q.y > bx.y - pad && q.y < bx.y + bx.h + pad;
    const ringNodes = [...g.querySelectorAll("button.n.t1")].filter((n) => n.querySelector(".lb.placed") && getComputedStyle(n).visibility !== "hidden");
    const labels = ringNodes.map((n) => ({ id: n.dataset.id, b: box(n.querySelector(".lb.placed")), dot: (() => { const d = box(n.querySelector(".dot")); return { x: d.x + d.w / 2, y: d.y + d.h / 2 }; })() }));
    const shrink = (bx) => ({ x: bx.x + 1, y: bx.y + 1, w: bx.w - 2, h: bx.h - 2 });
    const crossed = [], far = [], inner = [], tight = [];
    let knocked = 0;
    for (const path of g.querySelectorAll("svg.threads path.th")) {
      const mid = path.closest("[mask]")?.getAttribute("mask")?.match(/#([^)]+)/)?.[1];
      const ko = mid ? [...document.getElementById(mid).querySelectorAll('rect[fill="#000"]')].map((r) => ({ x: +r.getAttribute("x"), y: +r.getAttribute("y"), w: +r.getAttribute("width"), h: +r.getAttribute("height") })) : [];
      const len = path.getTotalLength();
      const hits = new Set();
      for (let t = 0; t <= len; t += 1.5) {
        const q = path.getPointAtLength(t);
        for (const l of labels) if (inB(q, shrink(l.b))) { if (ko.some((k) => inB(q, k))) { if (path.classList.contains("focus")) knocked++; } else hits.add(l.id); }
      }
      for (const id of hits) crossed.push(`${path.getAttribute("class")} through ${id}`);
    }
    for (const l of labels) {
      const dx = Math.max(l.b.x - l.dot.x, 0, l.dot.x - l.b.x - l.b.w), dy = Math.max(l.b.y - l.dot.y, 0, l.dot.y - l.b.y - l.b.h);
      if (Math.hypot(dx, dy) > 24) far.push(`${l.id} ${Math.round(Math.hypot(dx, dy))}px`);
      const ox = l.dot.x - cx, oy = l.dot.y - cy, lx = l.b.x + l.b.w / 2 - l.dot.x, ly = l.b.y + l.b.h / 2 - l.dot.y;
      if (ox * lx + oy * ly < 0) inner.push(l.id);
    }
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i].b, c = labels[j].b;
      if (a.x < c.x + c.w + 6 && c.x < a.x + a.w + 6 && a.y < c.y + c.h + 8 && c.y < a.y + a.h + 8) tight.push(`${labels[i].id} / ${labels[j].id}`);
    }
    return { names: labels.length, crossed, far, inner, tight, knocked };
  });
  if (OUT) await p.screenshot({ path: `${OUT}/ring-${s.id}.png` });
  await p.close();
}
await b.close();
console.log("| Genre | Ring names | Crossed | Far | Inner | Tight | Ring-thread points knocked out |");
console.log("| --- | --- | --- | --- | --- | --- | --- |");
let total = 0, ko = 0, koN = 0;
for (const [k, r] of Object.entries(res)) {
  total += r.crossed.length + r.far.length + r.inner.length + r.tight.length; ko += r.knocked; if (r.knocked) koN++;
  console.log(`| ${k} | ${r.names} | ${r.crossed.length} | ${r.far.length} | ${r.inner.length} | ${r.tight.length} | ${r.knocked} |`);
}
console.log(`\nProblems: ${total} (knockouts in use in ${koN} of ${Object.keys(res).length} rings, ${ko} points)`);
for (const [k, r] of Object.entries(res)) for (const kind of ["crossed", "far", "inner", "tight"]) for (const x of r[kind]) console.log(`  ${k} ${kind}: ${x}`);
