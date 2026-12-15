// Timeline label check (S8; slice 2 critic gaps 2, 4 and 6) on the laptop, 1440 × 900. Per view it counts:
//   names    two row names (with their link words) whose boxes overlap
//   ownbar   a row's name over its own bar, tail or roots
//   bars     an ended span drawn shorter than 10 px, or not at all
//   sides    label side flips more than once going down the rows (one side, flipping at most once at a band edge)
//   heads    band headings that overlap each other, run past their band, or are missing
//   ticks    year labels that overlap
//   curves   a link curve visibly through a row's name (points under the curves' knockout don't count)
// Views: music and philosophy with nothing open, and music with a card open (jazz, trip hop, baroque, house music),
// each at the window's top, middle and bottom.
// Usage: node timeline-labels.mjs http://localhost:3011
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const BASE = process.argv[2] ?? "http://localhost:3011";
const b = await chromium.launch({ channel: "chrome" });
const views = [{ field: "music" }, { field: "philosophy" }, ...["jazz", "trip-hop", "baroque-music", "house-music"].map((open) => ({ field: "music", open })), { field: "philosophy", open: "existentialism" }];
const res = {};
for (const v of views) for (const at of ["top", "mid", "end"]) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((f) => localStorage.setItem("11-meander:field", JSON.stringify(f)), v.field);
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: "networkidle" });
  await p.mouse.move(1430, 890);
  await p.getByRole("button", { name: "Timeline", exact: true }).click(); await p.waitForTimeout(900);
  if (v.open) { await p.locator(`.tb[data-id="${v.open}"]`).dispatchEvent("click"); await p.waitForTimeout(700); }
  await p.evaluate((at) => { const w = document.querySelector(".tl-win"); if (w && at !== "top") w.scrollTop = at === "mid" ? (w.scrollHeight - w.clientHeight) / 2 : w.scrollHeight; w?.dispatchEvent(new Event("scroll")); }, at);
  await p.mouse.move(1430, 890); await p.waitForTimeout(400);
  res[`${v.field}${v.open ? `-open-${v.open}` : ""}-${at}`] = await p.evaluate(() => {
    const tl = document.querySelector(".desk .timeline");
    const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const over = (a, c, pad = 0.5) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > pad && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > pad;
    const win = tl.querySelector(".tl-win").getBoundingClientRect();
    const inWin = (bx) => bx.y + bx.h > win.top + 2 && bx.y < win.bottom - 2;
    const rows = [...tl.querySelectorAll(".tb")].map((t) => {
      const lb = t.querySelector(".tl-lb.placed");
      const nm = lb?.querySelector(".nm");
      // a name's box: its text and its link word (the label's own padding is a hit area, not ink)
      const parts = lb ? [nm, lb.querySelector(".tl-vb")].filter(Boolean).map(R) : [];
      const box = parts.length ? parts.reduce((u, q) => { const x = Math.min(u.x, q.x), y = Math.min(u.y, q.y); return { x, y, w: Math.max(u.x + u.w, q.x + q.w) - x, h: Math.max(u.y + u.h, q.y + q.h) - y }; }) : null;
      return { id: t.dataset.id, t, lb, box, nm: nm ? R(nm) : null, side: lb ? ["before", "start", "after"].find((c) => lb.classList.contains(c)) : null };
    });
    const names = [], ownbar = [], bars = [], sides = [], heads = [], ticks = [], curves = [];
    const seen = rows.filter((r) => r.box && inWin(r.box));
    for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) if (over(seen[i].box, seen[j].box)) names.push(`${seen[i].id} / ${seen[j].id}`);
    for (const r of rows) {
      if (!r.nm) continue;
      for (const k of r.t.querySelectorAll(".bar, .tail, .roots")) { const kb = R(k); kb.y -= 1; kb.h = Math.max(kb.h, 2); if (over(r.nm, kb, 1)) ownbar.push(`${r.id} over its ${k.className}`); }
    }
    // ended spans (no tail, a fixed end) must show a bar of 10 px or more
    for (const r of rows) {
      const bar = r.t.querySelector(".bar"), tail = r.t.querySelector(".tail");
      if (tail || r.t.classList.contains("open")) continue;
      if (!bar || R(bar).w < 9.5) bars.push(`${r.id} bar ${bar ? R(bar).w.toFixed(1) : "none"}px`);
    }
    let flips = 0, last = null;
    for (const r of rows) { if (!r.side) continue; const s = r.side === "before" ? "L" : "R"; if (last && s !== last) flips++; last = s; }
    if (flips > 1) sides.push(`${flips} flips`);
    const hs = [...tl.querySelectorAll(".tl-eras li")].map((e) => ({ t: e.textContent, b: R(e) }));
    const divs = [...tl.querySelectorAll(".tl-svg line.div")].map((l) => l.getBoundingClientRect().left);
    const edges = [tl.querySelector(".tl-svg line.axis").getBoundingClientRect().left, ...divs, tl.querySelector(".tl-svg line.axis").getBoundingClientRect().right];
    if (hs.length !== edges.length - 1) heads.push(`${hs.length} headings for ${edges.length - 1} bands`);
    for (let i = 0; i < hs.length; i++) {
      for (let j = i + 1; j < hs.length; j++) if (over(hs[i].b, hs[j].b)) heads.push(`${hs[i].t} / ${hs[j].t}`);
      const right = edges[i + 1];
      if (right != null && hs[i].b.x + hs[i].b.w > right + 0.5) heads.push(`${hs[i].t} runs ${Math.round(hs[i].b.x + hs[i].b.w - right)}px past its band`);
    }
    const tk = [...tl.querySelectorAll(".tl-ticks li")].map((e) => ({ t: e.textContent, b: R(e) }));
    for (let i = 0; i + 1 < tk.length; i++) if (over(tk[i].b, tk[i + 1].b, 0)) ticks.push(`${tk[i].t} / ${tk[i + 1].t}`);
    const svg = tl.querySelector(".tl-lks"), sr = svg.getBoundingClientRect();
    const ko = [...svg.querySelectorAll('mask rect[fill="#000"]')].map((r) => ({ x: sr.left + +r.getAttribute("x"), y: sr.top + +r.getAttribute("y"), w: +r.getAttribute("width"), h: +r.getAttribute("height") }));
    for (const path of svg.querySelectorAll("path.lk")) {
      const len = path.getTotalLength(), hit = new Set();
      for (let t = 0; t <= len; t += 1.5) {
        const q = path.getPointAtLength(t), x = sr.left + q.x, y = sr.top + q.y;
        if (y < win.top || y > win.bottom) continue;
        for (const r of seen) { const n = r.box; if (x > n.x + 1 && x < n.x + n.w - 1 && y > n.y + 1 && y < n.y + n.h - 1 && !ko.some((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h)) hit.add(r.id); }
      }
      for (const id of hit) curves.push(`curve through ${id}`);
    }
    return { rows: seen.length, heads0: hs.map((h) => h.t).join(" | "), names, ownbar, bars, sides, heads, ticks, curves };
  });
  await ctx.close();
}
await b.close();
console.log("| View | Rows in view | Name overlaps | Name over own bar | Missing bars | Side flips | Headings | Ticks | Curves through names |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
let total = 0;
const K = ["names", "ownbar", "bars", "sides", "heads", "ticks", "curves"];
for (const [k, r] of Object.entries(res)) { total += K.reduce((s, x) => s + r[x].length, 0); console.log(`| ${k} | ${r.rows} | ${K.map((x) => r[x].length).join(" | ")} |`); }
console.log(`\nProblems: ${total}`);
console.log(`Band headings (music, card open): ${res["music-open-jazz-top"].heads0}`);
for (const [k, r] of Object.entries(res)) for (const x of K) for (const m of r[x]) console.log(`  ${k} ${x}: ${m}`);
