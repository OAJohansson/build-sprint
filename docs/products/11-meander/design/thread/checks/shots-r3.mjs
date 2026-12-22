// Round 3, T11 only: ask, reveal, kept, phone, empty, one school, the worst case (fold none and fold), and the entry line.
// node shots-r3.mjs http://localhost:3111 <outdir>
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const HIDE = ".proto-picker, nextjs-portal, .gswitch { display: none !important; }";
const b = await chromium.launch({ channel: "chrome" });
const ctxFor = async (w, h) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript(() => { localStorage.clear(); localStorage.setItem("11-meander:field", JSON.stringify("philosophy")); localStorage.setItem("11-meander:globe-proto", JSON.stringify("a4")); });
  return ctx;
};
const errors = [];
const page = async (w, h, q) => {
  const c = await ctxFor(w, h); const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${q}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") errors.push(`${q}: ${m.text()}`); });
  await p.goto(`${BASE}/?globe=a4&menu=m1&thread=t11${q}`); await p.waitForTimeout(1800); return [c, p];
};
const open = async (p, where) => { await p.click(`${where} .mbtn`); await p.waitForTimeout(250); await p.click(`${where} .smthread`); await p.waitForTimeout(600); };
const shot = async (p, name, full = false) => { await p.addStyleTag({ content: HIDE }); await p.mouse.move(w0(p), 5); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full }); console.log(name); };
const w0 = (p) => p.viewportSize().width - 5;
const scrollCardTo = (p, sel, label) => p.evaluate(([sel, label]) => {
  const h = [...document.querySelectorAll(`${sel} .tp-sl .tkick`)].find((x) => x.textContent === label);
  const card = h?.closest(".card"); if (h && card) card.scrollTop += h.getBoundingClientRect().top - card.getBoundingClientRect().top - 120;
  else if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 160);
}, [sel, label]);
const D = ".desk", P = ".phone";

// laptop: ask, reveal, kept
{ const [c, p] = await page(1440, 900, "");
  await open(p, D); await shot(p, "t11-laptop-ask");
  await p.locator(`${D} .tp-go`).first().click(); await p.waitForTimeout(400); await shot(p, "t11-laptop-reveal");
  await p.locator(`${D} .tp-mark.got`).first().click(); await p.waitForTimeout(500); await shot(p, "t11-laptop-kept");
  await c.close(); }
// phone: ask, reveal
{ const [c, p] = await page(390, 844, "");
  await open(p, P); await shot(p, "t11-phone-ask");
  await p.locator(`${P} .tp-go`).first().click(); await p.waitForTimeout(400); await shot(p, "t11-phone-reveal");
  await c.close(); }
// empty and one, laptop and phone
for (const data of ["empty", "one"]) for (const [w, h, where] of [[1440, 900, D], [390, 844, P]]) {
  const [c, p] = await page(w, h, `&tdata=${data}`); await open(p, where); await shot(p, `t11-${w > 500 ? "laptop" : "phone"}-${data}`); await c.close();
}
// worst case: fold none (top and at Not asked yet), fold (at Not asked yet, then opened)
{ const [c, p] = await page(1440, 900, "&tdata=many&tfold=none"); await open(p, D);
  await shot(p, "t11-laptop-many-top"); await scrollCardTo(p, D, "Not asked yet"); await shot(p, "t11-laptop-many-foldnone"); await c.close(); }
{ const [c, p] = await page(1440, 900, "&tdata=many&tfold=fold"); await open(p, D);
  await scrollCardTo(p, D, "Not asked yet"); await shot(p, "t11-laptop-many-fold");
  await p.click(`${D} .tp-slmore`); await p.waitForTimeout(400); await shot(p, "t11-laptop-many-fold-opened"); await c.close(); }
{ const [c, p] = await page(390, 844, "&tdata=many&tfold=fold"); await open(p, P);
  await scrollCardTo(p, P, "Not asked yet"); await shot(p, "t11-phone-many-fold"); await c.close(); }
// entry: the quiet line on the map (closed), then what it opens
{ const [c, p] = await page(1440, 900, "&tentry=line"); await shot(p, "t11-laptop-entry-line");
  await p.click(`${D} .tp-quietline`); await p.waitForTimeout(600); await shot(p, "t11-laptop-entry-line-open"); await c.close(); }
{ const [c, p] = await page(390, 844, "&tentry=line"); await p.evaluate(() => { const e = document.querySelector(".phone .tp-quietline"); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 160); });
  await shot(p, "t11-phone-entry-line"); await c.close(); }
{ const [c, p] = await page(1440, 900, "&tentry=none"); await shot(p, "t11-laptop-entry-none"); await c.close(); }
// break-ui: 320 wide, worst case
{ const [c, p] = await page(320, 700, "&tdata=many&tfold=fold"); await open(p, P); await shot(p, "t11-phone320-many"); await c.close(); }
console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
await b.close();
