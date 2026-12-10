// Your thread directions: per direction a laptop shot of the ask, one mid-reveal, a phone shot; run against the dev server.
// node shots.mjs http://localhost:3111 <outdir> [t1,t2,...]
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT, ONLY] = process.argv.slice(2);
const ALL = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9", "t10", "t11"];
const list = ONLY ? ONLY.split(",") : ALL;
const HIDE = ".proto-picker, nextjs-portal, .gswitch { display: none !important; }";
const b = await chromium.launch({ channel: "chrome" });
const ctxFor = async (w, h, field = "philosophy") => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript(([f]) => { localStorage.clear(); localStorage.setItem("11-meander:field", JSON.stringify(f)); localStorage.setItem("11-meander:globe-proto", JSON.stringify("a4")); }, [field]);
  return ctx;
};
const open = async (p, where) => { await p.click(`${where} .mbtn`); await p.waitForTimeout(250); await p.click(`${where} .smthread`); await p.waitForTimeout(600); };
const shot = async (p, name) => { await p.addStyleTag({ content: HIDE }); await p.mouse.move(1435, 5); await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${name}.png` }); console.log(name); };
const turnTo = async (p, id) => { const sel = `.desk .globe.spin button.n[data-id="${id}"]`; for (let i = 0; i < 30 && !(await p.locator(sel).count()); i++) { await p.focus(".desk .globe.spin"); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(300); } 
  // then nudge it toward the middle: try each arrow, keep the ones that bring the dot closer
  const dist = () => p.evaluate((sel) => { const d = document.querySelector(sel + " .dot"); const g = document.querySelector(".desk .globe.spin"); if (!d || !g) return 1e9; const r = d.getBoundingClientRect(), q = g.getBoundingClientRect(); const k = q.width / 1440; return Math.hypot((r.left - q.left) / k - +g.dataset.gx + 120, (r.top - q.top) / k - +g.dataset.gy); }, sel);
  for (let i = 0; i < 10; i++) {
    let best = await dist(), moved = false;
    for (const [k, back] of [["ArrowUp", "ArrowDown"], ["ArrowDown", "ArrowUp"], ["ArrowLeft", "ArrowRight"], ["ArrowRight", "ArrowLeft"]]) {
      await p.focus(".desk .globe.spin"); await p.keyboard.press(k); await p.waitForTimeout(320);
      const d = await dist(); if (d < best - 4) { best = d; moved = true; break; }
      await p.keyboard.press(back); await p.waitForTimeout(320);
    }
    if (!moved) break;
  }
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.mouse.move(1435, 5); await p.waitForTimeout(900); };
for (const t of list) {
  // ---- laptop
  const ctx = await ctxFor(1440, 900);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/?globe=a4&menu=m1&thread=${t}`); await p.waitForTimeout(1800);
  const D = ".desk";
  if (t === "t2" || t === "t3") { await shot(p, `${t}-laptop-ask`); }
  if (t === "t4") { await turnTo(p, "existentialism"); await shot(p, `${t}-laptop-ask`); }
  if (t === "t2") { await p.click(`${D} .tp-quietline`); await p.waitForTimeout(600); await shot(p, `${t}-laptop-open`); }
  if (!["t2", "t3", "t4"].includes(t)) { await open(p, D); await shot(p, `${t}-laptop-ask`); }
  // reveal
  if (t === "t4") { await p.click(`${D} .tp-gring.fading`); await p.waitForTimeout(300); }
  if (t === "t7") { await p.click(`${D} .tp-today`); await p.waitForTimeout(300); }
  if (t === "t10") { await p.click(`${D} .tp-ledger.fading button`); await p.waitForTimeout(300); }
  const typeIn = await p.locator(`${D} .tp-type, ${D} .tp-talk .you input`).first();
  if (["t1", "t5", "t9"].includes(t) && await typeIn.count()) await typeIn.fill(t === "t9" ? "house? and techno" : "House, and maybe hip-hop");
  await p.locator(`${D} .tp-go`).first().click(); await p.waitForTimeout(500);
  if (t === "t5") await p.evaluate(() => { const w = document.querySelector(".desk .tp-pagewrap"); const r = document.querySelector(".desk .tp-marks"); if (w && r) w.scrollTop = r.getBoundingClientRect().top / (w.getBoundingClientRect().width / 1440) - 520; });
  await shot(p, `${t}-laptop-reveal`);
  // t11: after "Got it" the school sits under Still with you and its knot is tied
  if (t === "t11") { await p.locator(`${D} .tp-mark.got`).first().click(); await p.waitForTimeout(500); await shot(p, `${t}-laptop-kept`); }
  await ctx.close();
  // t11: the empty and one-school states, laptop and phone
  if (t === "t11") for (const data of ["empty", "one"]) {
    for (const [w, h, where] of [[1440, 900, D], [390, 844, ".phone"]]) {
      const c = await ctxFor(w, h); const r = await c.newPage();
      await r.goto(`${BASE}/?globe=a4&menu=m1&thread=${t}&tdata=${data}`); await r.waitForTimeout(1500);
      await open(r, where); await shot(r, `${t}-${w > 500 ? "laptop" : "phone"}-${data}`); await c.close();
    }
  }
  // ---- phone
  const pc = await ctxFor(390, 844);
  const q = await pc.newPage();
  await q.goto(`${BASE}/?globe=a4&menu=m1&thread=${t}`); await q.waitForTimeout(1500);
  if (t === "t2" || t === "t3") { await q.evaluate(() => { const e = document.querySelector(".phone .tp-quietline, .phone .tp-edge"); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 120); }); await shot(q, `${t}-phone-ask`); }
  else { await open(q, ".phone"); await shot(q, `${t}-phone`); }
  await pc.close();
}
await b.close();
