// Hover check (slice 2 critic r5) on the laptop spin globe, 1440 × 900. For every music genre it turns the globe until
// the genre is on the front, notes the names shown at rest, then points at the genre's dot and counts:
//   broken   a lit line drawn under a mask (a name could cut it), or with a point under a visible name's box (beyond
//            12 px from either end, so a name beside its own dot doesn't count)
//   ends     a lit line that doesn't start and end at the dots of the two schools it links (within 4 px)
//   lost     a name shown at rest that is gone during the hover (the dimming must be the same for every non-neighbour)
//   dimming  two non-neighbour names with different opacities
//   rim      a far-side neighbour's rim name in a different size from the other names, or with a second dot
// Usage: node hover-lines.mjs http://localhost:3011 [folder for screenshots] ; ONLY=house-music,afrobeats to pick genres
import fs from "node:fs";
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const SCHOOLS = JSON.parse(fs.readFileSync(new URL("../../../../../../apps/11-meander/src/content/music/schools.json", import.meta.url), "utf8")).schools;
const ids = SCHOOLS.filter((s) => !process.env.ONLY || process.env.ONLY.split(",").includes(s.id)).map((s) => s.id);
const b = await chromium.launch({ channel: "chrome" });

const press = async (p, key, n) => { for (let i = 0; i < n; i++) { await p.keyboard.press(key); await p.waitForTimeout(60); } };
const turnTo = async (p, id) => {
  const sel = `.desk .globe.spin main > button.n[data-id="${id}"]`;
  // tilt down in steps, then up past the start, so schools near either pole come round too
  for (const [key, tilt] of [["", 0], ["ArrowDown", 3], ["ArrowDown", 3], ["ArrowDown", 3], ["ArrowUp", 12], ["ArrowUp", 3], ["ArrowUp", 3], ["ArrowUp", 3]]) {
    if (tilt) { await p.focus(".desk .globe.spin"); await press(p, key, tilt); }
    for (let i = 0; i < 26 && !(await p.locator(sel).count()); i++) { await p.focus(".desk .globe.spin"); await press(p, "ArrowRight", 1); }
    if (await p.locator(sel).count()) break;
  }
  // then on towards the middle, as a reader would turn a school into view before pointing at it
  const far = async () => p.evaluate((sel) => { const g = document.querySelector(".desk .globe.spin"), r0 = g.getBoundingClientRect(), d = document.querySelector(sel + " .dot")?.getBoundingClientRect();
    return d ? Math.hypot(d.left + d.width / 2 - r0.left - +g.dataset.gx, d.top + d.height / 2 - r0.top - +g.dataset.gy) / +g.dataset.gr : Infinity; }, sel);
  const back = { ArrowRight: "ArrowLeft", ArrowLeft: "ArrowRight", ArrowUp: "ArrowDown", ArrowDown: "ArrowUp" };
  let f = await far();
  for (let i = 0; i < 12 && f > 0.6; i++) {
    let moved = false;
    for (const k of Object.keys(back)) {
      await p.focus(".desk .globe.spin"); await press(p, k, 1); const f2 = await far();
      if (f2 < f - 0.01) { f = f2; moved = true; break; }
      await press(p, back[k], 1);
    }
    if (!moved) break;
  }
  await p.waitForTimeout(150);
  return sel;
};
const names = (p) => p.evaluate(() => [...document.querySelectorAll(".desk .globe.spin main > button.n")]
  .filter((n) => { const l = n.querySelector(".lb.placed"); return l && getComputedStyle(l).visibility !== "hidden" && +getComputedStyle(n).opacity > 0.05; })
  .map((n) => n.dataset.id));

const res = {};
let unreached = [];
for (const id of ids) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("11-meander:field", JSON.stringify("music")));
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForSelector(".desk .globe.spin .lb.placed");
  await p.waitForTimeout(600);
  const sel = await turnTo(p, id);
  if (!(await p.locator(sel).count())) { unreached.push(id); await ctx.close(); continue; }
  await p.mouse.move(1430, 890); await p.waitForTimeout(250);
  const rest = await names(p);
  const bb = await p.locator(sel + " .dot").first().boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(400);
  const r = await p.evaluate(([id, rest]) => {
    const g = document.querySelector(".desk .globe.spin"), r0 = g.getBoundingClientRect();
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height }; };
    const mid = (e) => { const c = box(e); return { x: c.x + c.w / 2, y: c.y + c.h / 2 }; };
    const out = { broken: [], ends: [], lost: [], dimming: [], rim: [] };
    const nodes = [...g.querySelectorAll("main > button.n")];
    const byId = new Map(nodes.map((n) => [n.dataset.id, n]));
    const labels = [...g.querySelectorAll(".lb.placed")].filter((l) => getComputedStyle(l).visibility !== "hidden" && +getComputedStyle(l.closest(".n")).opacity > 0.05)
      .map((l) => ({ id: l.closest(".n").dataset.id ?? "rim", b: box(l) }));
    const svg = g.querySelector("svg.threads");
    for (const path of svg.querySelectorAll("path.th.lit")) {
      const d = path.getAttribute("d"); if (!d) continue;
      const tag = path.parentElement.closest("g[mask]") ? "under a mask" : null;
      const L = path.getTotalLength(), pts = [];
      for (let i = 0; i <= 60; i++) { const q = path.getPointAtLength((L * i) / 60); pts.push({ x: q.x, y: q.y, s: (L * i) / 60 }); }
      // the two ends: which schools' dots they sit on
      const dots = nodes.map((n) => ({ id: n.dataset.id, c: mid(n.querySelector(".dot")) }));
      const at = (q) => dots.filter((d) => Math.hypot(d.c.x - q.x, d.c.y - q.y) <= 4).map((d) => d.id);
      const a = at(pts[0]), z = at(pts[pts.length - 1]);
      const who = `${a[0] ?? "?"}–${z[0] ?? "?"}`;
      if (tag) out.broken.push(`${who} ${tag}`);
      if (!a.length || !z.length || !(a.includes(id) || z.includes(id))) out.ends.push(`${who} (${Math.round(pts[0].x)},${Math.round(pts[0].y)} → ${Math.round(pts.at(-1).x)},${Math.round(pts.at(-1).y)})`);
      for (const l of labels) {
        const hit = pts.filter((q) => q.s > 12 && q.s < L - 12 && q.x > l.b.x && q.x < l.b.x + l.b.w && q.y > l.b.y && q.y < l.b.y + l.b.h);
        if (hit.length) out.broken.push(`${who} under ${l.id} (${hit.length} pts)`);
      }
    }
    const nb = new Set([id, ...[...svg.querySelectorAll("path.th.lit")].length ? nodes.filter((n) => n.classList.contains("lit")).map((n) => n.dataset.id) : []]);
    for (const r of rest) {
      const n = byId.get(r), l = n?.querySelector(".lb.placed");
      if (!n || !l || getComputedStyle(l).visibility === "hidden" || +getComputedStyle(n).opacity <= 0.05) out.lost.push(r);
    }
    const ops = new Map();
    for (const n of nodes) {
      if (nb.has(n.dataset.id) || !n.querySelector(".lb.placed") || getComputedStyle(n.querySelector(".lb.placed")).visibility === "hidden") continue;
      const o = (+getComputedStyle(n).opacity * +getComputedStyle(n.querySelector(".lb")).opacity).toFixed(2);
      ops.set(o, [...(ops.get(o) ?? []), n.dataset.id]);
    }
    if (ops.size > 1) out.dimming.push([...ops].map(([o, v]) => `${o}: ${v.slice(0, 3).join(", ")}${v.length > 3 ? "…" : ""}`).join(" | "));
    const size = (e) => getComputedStyle(e).fontSize;
    const ref = g.querySelector("main > button.n .lb b");
    for (const s of g.querySelectorAll(".rimn")) {
      const nm = s.textContent.trim().slice(0, 24);
      if (ref && size(s.querySelector("b")) !== size(ref)) out.rim.push(`${nm} ${size(s.querySelector("b"))} vs ${size(ref)}`);
      const dot = mid(s.querySelector(".dot"));
      const twins = [...svg.querySelectorAll("circle.bk.lit")].filter((c) => { const q = mid(c); return Math.hypot(q.x - dot.x, q.y - dot.y) < 60; });
      if (s.querySelectorAll(".dot").length !== 1 || twins.length) out.rim.push(`${nm} has ${s.querySelectorAll(".dot").length + twins.length} dots`);
    }
    return out;
  }, [id, rest]);
  const bad = Object.values(r).reduce((a, v) => a + v.length, 0);
  if (bad) res[id] = r;
  if (OUT) await p.screenshot({ path: `${OUT}/hover-${id}.png` });
  await ctx.close();
}
await b.close();
const total = Object.values(res).reduce((a, r) => a + Object.values(r).reduce((x, v) => x + v.length, 0), 0);
console.log(JSON.stringify(res, null, 1));
console.log(`hovered ${ids.length - unreached.length}/${ids.length}${unreached.length ? ` (not reached by turning: ${unreached.join(", ")})` : ""}; problems ${total + unreached.length}`);
