// Label check (eval S2, canvas comment 3) on the laptop spin globe, 1440 × 900. For each view it counts, among the
// visible names (`.lb.placed`) and group names (`.region`):
//   rim      a label with any corner past the globe's rim (data-gx/gy/gr on .globe.spin)
//   overlap  two labels whose boxes overlap
//   dot      a label over another school's dot
//   ui       a label over the title, the card, the header or the groups list
//   region   L68: a group name shows only while its group is picked in the list. In a view with nothing picked, any
//            group name on the globe is a problem, and on the laptop always (T131). On the phone, with a group picked, its
//            name must be there, and (T87:
//            the other schools are dimmed, so the lighting shows which belong and the name only has to sit by a lit
//            cluster of its own; distances from the name's box):
//              - its nearest visible member is within 70 px on the laptop, 40 px on the phone;
//              - its nearest 3 lit schools are all members (dimmed non-members don't count)
// Views per field: the overview, 8 rotations (yaw in 42° steps, every other one tilted 28°), two open schools, one
// hover, a topic switch from the other field after a spin (through the header's topic button and the menu), and two
// picked groups (one clicked in the list, which turns the globe to it; one with its row only hovered).
// Then the phone at 390 × 844 (the globe above the list): the overview, 8 rotations and one picked group (a tap on
// its heading in the list) per field.
// Turns run with reduced motion, so each lands at once.
// Usage: node rim-spin.mjs http://localhost:3011 <folder for screenshots>
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome" });

const check = (p, root = ".desk", W0 = 1440, pick = null) => p.evaluate(([root, W0, pick]) => {
  const g = document.querySelector(`${root} .globe.spin`), r0 = g.getBoundingClientRect();
  const k = r0.width / W0, cx = +g.dataset.gx, cy = +g.dataset.gy, R = +g.dataset.gr;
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
  const stage = document.querySelector(root === ".desk" ? ".desk .stage" : root);
  const fixed = root !== ".desk" ? [] : [...stage.querySelectorAll(".title .here, .title h1, .title p, .card, header .mbtn, header .wm, header .fcur, header .menu, .gindex .gt, .gindex li")].filter((e) => e.offsetParent).map((e) => ({ e, b: box(e) }));
  for (const l of labels) for (const f of fixed) if (over(l.b, f.b, 0.5)) ui.push(`${name(l.e)} over ${f.e.className || f.e.tagName.toLowerCase()}`);
  const region = [];
  const schools = [...g.querySelectorAll("main > button.n")].filter((e) => getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e).opacity > 0.05)
    .map((e) => ({ e, b: box(e.querySelector(".dot")), lit: e.classList.contains("lit") }));
  const names = [...g.querySelectorAll(".region")].filter(seen);
  // slice 2 critic r3 gap 5: the laptop shows no group name over the globe (the list beside it names the group)
  if (!pick || root === ".desk") for (const r of names) region.push(`${name(r)} shows ${pick ? "on the laptop" : "with nothing picked"}`);
  else {
    if (!names.some((r) => r.dataset.group === pick)) region.push(`${pick} picked but its name is missing`);
    for (const r of names) {
      if (r.dataset.group !== pick) { region.push(`${name(r)} shows but ${pick} is picked`); continue; }
      const c = box(r), maxD = root === ".desk" ? 70 : 40;
      const byD = schools.map((s) => { const x = s.b.x + s.b.w / 2, y = s.b.y + s.b.h / 2; return { s, d: Math.hypot(Math.max(c.x - x, 0, x - c.x - c.w), Math.max(c.y - y, 0, y - c.y - c.h)) }; })
        .sort((p, q) => p.d - q.d);
      const member = byD.find(({ s }) => s.e.dataset.group === pick);
      if (!member || member.d > maxD) region.push(`${name(r)}: nearest member ${member ? `${member.s.e.dataset.id} ${Math.round(member.d)}px` : "none"} (max ${maxD})`);
      for (const { s } of byD.filter(({ s }) => s.lit).slice(0, 3)) if (s.e.dataset.group !== pick) region.push(`${name(r)}: lit ${s.e.dataset.id} (${s.e.dataset.group}) among the nearest 3 lit`);
    }
  }
  return { labels: labels.length, names: names.map(name).join(", "), rim, overlap, dot, ui, region };
}, [root, W0, pick]);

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
views.push({ field: "music", name: "switch-music-to-philosophy", yaw: 6, to: "Philosophy" }, { field: "philosophy", name: "switch-philosophy-to-music", yaw: 6, to: "Music" });
views.push({ field: "music", name: "music-group-electronic", group: "Electronic", click: true }, { field: "music", name: "music-group-hover-rock", group: "Rock" });
views.push({ field: "philosophy", name: "philosophy-group-modern", group: "Modern", click: true }, { field: "philosophy", name: "philosophy-group-hover-ancient", group: "Ancient" });

const res = {};
for (const v of views) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((f) => localStorage.setItem("11-meander:field", JSON.stringify(f)), v.field);
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForSelector(".desk .globe.spin .lb.placed");
  await p.waitForTimeout(800);
  if (v.yaw) { await p.focus(".desk .globe.spin"); await press(p, "ArrowRight", v.yaw); await press(p, "ArrowDown", v.tilt); await p.waitForTimeout(300); }
  if (v.to) { await p.click(".desk header .fcur"); await p.locator("#side-menu .smt", { hasText: v.to }).click(); await p.waitForTimeout(800); }
  if (v.open) { const sel = await turnTo(p, v.open); await p.locator(sel).first().dispatchEvent("click"); await p.waitForTimeout(900); }
  if (v.hover) { const sel = await turnTo(p, v.hover); const bb = await p.locator(sel + " .dot").first().boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(400); }
  else if (!v.group) await p.mouse.move(1430, 890);
  let pick = null;
  if (v.group) {
    const row = p.locator(".desk .gindex .gh", { hasText: new RegExp(`^${v.group}$`, "i") }).first();
    if (v.click) await row.click(); else await row.hover();
    await p.waitForTimeout(900);
    pick = await row.getAttribute("data-group");
  }
  res[v.name] = await check(p, ".desk", 1440, pick);
  if (OUT) await p.screenshot({ path: `${OUT}/${v.name}.png` });
  await ctx.close();
}
// the phone
for (const field of ["music", "philosophy"]) for (let i = 0; i <= 9; i++) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", hasTouch: true, isMobile: true });
  await ctx.addInitScript((f) => localStorage.setItem("11-meander:field", JSON.stringify(f)), field);
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForSelector(".phone .globe.spin .lb.placed");
  await p.waitForTimeout(800);
  if (i && i < 9) { await p.focus(".phone .globe.spin"); await press(p, "ArrowRight", 3 * i); await press(p, "ArrowDown", i % 2 ? 0 : 2); await p.waitForTimeout(300); }
  const group = field === "music" ? "Electronic" : "Modern";
  let pick = null;
  if (i === 9) {
    const h = p.locator(".phone .famh button", { hasText: new RegExp(`^${group}`, "i") }).first();
    pick = await h.getAttribute("data-group");
    await h.tap(); await p.waitForTimeout(1200);
  }
  const name = `phone-${field}-${i === 9 ? `group-${group.toLowerCase()}` : i ? `spin-${i}` : "overview"}`;
  res[name] = await check(p, ".phone", 390, pick);
  if (OUT) await p.locator(".phone .spin-phone").screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
}
await b.close();

console.log("| View | Labels | Group name shown | Past rim | Overlaps | Over dots | Over title/card/UI | Group name problems |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
let total = 0;
for (const [k, r] of Object.entries(res)) {
  total += r.rim.length + r.overlap.length + r.dot.length + r.ui.length + r.region.length;
  console.log(`| ${k} | ${r.labels} | ${r.names || "none"} | ${r.rim.length} | ${r.overlap.length} | ${r.dot.length} | ${r.ui.length} | ${r.region.length} |`);
}
console.log(`\nProblems: ${total}`);
for (const [k, r] of Object.entries(res)) for (const kind of ["rim", "overlap", "dot", "ui", "region"]) for (const x of r[kind]) console.log(`  ${k} ${kind}: ${x}`);
