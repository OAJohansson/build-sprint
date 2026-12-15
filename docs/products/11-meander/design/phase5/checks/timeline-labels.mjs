// Timeline label check (S8; slice 2 critic gaps 2, 4 and 6) on the laptop, 1440 × 900. Per view it counts:
//   names    two row names (with their link words) whose boxes overlap
//   ownbar   a row's name over its own bar, tail or roots
//   bars     an ended span drawn shorter than 10 px, or not at all
//   sides    label side flips more than once going down the rows (one side, flipping at most once at a band edge)
//   heads    band headings that overlap each other, run past their band, or are missing
//   ticks    year labels that overlap
//   curves   a link curve visibly through a row's name (points under the curves' knockout don't count), or one that
//            ends in mid-air: each must start at the current row's dot and end at the linked row's dot, or at a
//            chevron inside the window when that row is scrolled out of view (critic r2 gap 2); with a card open, none
//   offstage a name or heading past the stage's left edge, a heading wrapped to two lines or within 6 px of its divider
// Views: music and philosophy with nothing open, music with a card open (jazz, trip hop, baroque, house music) and
// with a row hovered (jazz, trip hop, house music), each at the window's top, middle and bottom.
// Usage: node timeline-labels.mjs http://localhost:3011
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const BASE = process.argv[2] ?? "http://localhost:3011";
const b = await chromium.launch({ channel: "chrome" });
const views = [{ field: "music" }, { field: "philosophy" }, ...["jazz", "trip-hop", "baroque-music", "house-music"].map((open) => ({ field: "music", open })), { field: "philosophy", open: "existentialism" },
  ...["jazz", "trip-hop", "house-music"].map((hover) => ({ field: "music", hover }))];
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
  if (v.hover) {
    // scroll the row into the window's middle third if the scroll put it out of view, then hover its dot
    const ok = await p.evaluate((id) => { const w = document.querySelector(".tl-win").getBoundingClientRect(), r = document.querySelector(`.tb[data-id="${id}"] .mk`).getBoundingClientRect(); return r.top > w.top + 30 && r.bottom < w.bottom - 30; }, v.hover);
    if (!ok) { await ctx.close(); continue; }
    const bb = await p.locator(`.tb[data-id="${v.hover}"] .mk`).boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(400);
  }
  res[`${v.field}${v.open ? `-open-${v.open}` : v.hover ? `-hover-${v.hover}` : ""}-${at}`] = await p.evaluate(([cur, card]) => {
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
    const names = [], ownbar = [], bars = [], sides = [], heads = [], ticks = [], curves = [], offstage = [];
    for (const r of rows) if (r.box && r.box.x < 0) offstage.push(`${r.id} starts at ${Math.round(r.box.x)}px`);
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
      if (right != null && hs[i].b.x + hs[i].b.w > right - 6) heads.push(`${hs[i].t} ends ${Math.round(right - hs[i].b.x - hs[i].b.w)}px from its divider`);
      if (hs[i].b.x < 0) offstage.push(`heading ${hs[i].t} at ${Math.round(hs[i].b.x)}px`);
      if (hs[i].b.h > 20) offstage.push(`heading ${hs[i].t} wraps (${Math.round(hs[i].b.h)}px tall)`);
    }
    const tk = [...tl.querySelectorAll(".tl-ticks li")].map((e) => ({ t: e.textContent, b: R(e) }));
    for (let i = 0; i + 1 < tk.length; i++) if (over(tk[i].b, tk[i + 1].b, 0)) ticks.push(`${tk[i].t} / ${tk[i + 1].t}`);
    const svg = tl.querySelector(".tl-lks"), sr = svg.getBoundingClientRect();
    const ko = [...svg.querySelectorAll('mask rect[fill="#000"]')].map((r) => ({ x: sr.left + +r.getAttribute("x"), y: sr.top + +r.getAttribute("y"), w: +r.getAttribute("width"), h: +r.getAttribute("height") }));
    const paths = [...svg.querySelectorAll("path.lk")];
    if (card && paths.length) curves.push(`${paths.length} curves with a card open`);
    const dot = (id) => { const m = tl.querySelector(`.tb[data-id="${id}"] .mk`).getBoundingClientRect(); return { x: m.left + m.width / 2, y: m.top + m.height / 2 }; };
    const chevrons = [...svg.querySelectorAll("path.lk-more")].map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const near = (a, c, d) => Math.hypot(a.x - c.x, a.y - c.y) <= d;
    const ends = new Set(rows.filter((r) => r.t.classList.contains("lit")).map((r) => r.id));
    for (const path of paths) {
      const len = path.getTotalLength(), s0 = path.getPointAtLength(0), s1 = path.getPointAtLength(len);
      const a = { x: sr.left + s0.x, y: sr.top + s0.y }, z = { x: sr.left + s1.x, y: sr.top + s1.y };
      if (!cur || !near(a, dot(cur), 3)) curves.push(`curve starts away from the current dot`);
      const atDot = [...ends].some((id) => near(z, dot(id), 3)), atChev = chevrons.some((c) => near(z, c, 6));
      if (!atDot && !atChev) curves.push(`curve ends in mid-air at ${Math.round(z.x)},${Math.round(z.y)}`);
      if (atChev && (z.y < win.top + 26 || z.y > win.bottom - 26)) curves.push(`chevron inside the fade`);
    }
    for (const path of paths) {
      const len = path.getTotalLength(), hit = new Set();
      for (let t = 0; t <= len; t += 1.5) {
        const q = path.getPointAtLength(t), x = sr.left + q.x, y = sr.top + q.y;
        if (y < win.top || y > win.bottom) continue;
        for (const r of seen) { const n = r.box; if (x > n.x + 1 && x < n.x + n.w - 1 && y > n.y + 1 && y < n.y + n.h - 1 && !ko.some((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h)) hit.add(r.id); }
      }
      for (const id of hit) curves.push(`curve through ${id}`);
    }
    return { rows: seen.length, heads0: hs.map((h) => h.t).join(" | "), names, ownbar, bars, sides, heads, ticks, curves, offstage };
  }, [v.hover ?? v.open ?? null, !!v.open]);
  await ctx.close();
}
await b.close();
console.log("| View | Rows in view | Name overlaps | Name over own bar | Missing bars | Side flips | Headings | Ticks | Curves | Off stage or wrapped |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
let total = 0;
const K = ["names", "ownbar", "bars", "sides", "heads", "ticks", "curves", "offstage"];
for (const [k, r] of Object.entries(res)) { total += K.reduce((s, x) => s + r[x].length, 0); console.log(`| ${k} | ${r.rows} | ${K.map((x) => r[x].length).join(" | ")} |`); }
console.log(`\nProblems: ${total}`);
console.log(`Band headings (music, card open): ${res["music-open-jazz-top"].heads0}`);
for (const [k, r] of Object.entries(res)) for (const x of K) for (const m of r[x]) console.log(`  ${k} ${x}: ${m}`);
