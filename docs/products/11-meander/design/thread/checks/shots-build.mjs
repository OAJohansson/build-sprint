// Your thread, slice 3 build (fixes Y1-Y13 and the map line): laptop 1440×900, phone 390×844 and 320 wide, with the dev-only test data.
// node shots-build.mjs http://localhost:3111 <outdir>
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const HIDE = "nextjs-portal { display: none !important; }";
const b = await chromium.launch({ channel: "chrome" });
const errors = [];
const page = async (w, h, q) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem("cleared")) { localStorage.clear(); sessionStorage.setItem("cleared", "1"); } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${q}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") errors.push(`${q}: ${m.text()}`); });
  await p.goto(`${BASE}/?${q}`); await p.waitForTimeout(1500);
  return p;
};
const where = (w) => (w < 1024 ? ".phone" : ".desk");
const open = async (p, w) => { await p.click(`${where(w)} .mbtn`); await p.waitForTimeout(300); await p.click(`${where(w)} .smthread`); await p.waitForTimeout(700); };
const shot = async (p, name, full = false) => { await p.addStyleTag({ content: HIDE }); await p.mouse.move(5, 895); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full }); console.log(name); };

// laptop
for (const [data, name] of [["week", "week"], ["one", "one"], ["empty", "empty"], ["many", "many"]]) {
  const p = await page(1440, 900, `tdata=${data}&treset`);
  if (data === "week") {
    await shot(p, "laptop-closed-line");
    await p.click(".desk .mbtn"); await p.waitForTimeout(300); await shot(p, "laptop-menu-due");
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    await p.click(".desk .recall-line"); await p.waitForTimeout(700);
  } else await open(p, 1440);
  await shot(p, `laptop-${name}`);
  if (data === "week") {
    await p.click(".desk .yt-go"); await p.waitForTimeout(300); await shot(p, "laptop-week-reveal");
    await p.click(".desk .yt-mark"); await p.waitForTimeout(500); await shot(p, "laptop-week-got");
    await p.click(".desk .yt-skip"); await p.waitForTimeout(400); await shot(p, "laptop-week-done");
    await p.click(".desk .yt-head .x"); await p.waitForTimeout(500); await shot(p, "laptop-week-done-closed");
    // the next day, after Got it on Disco: Disco's next question waits under Still with you
    await p.goto(`${BASE}/?tdata=week&tdays=1`); await p.waitForTimeout(1500);
    await p.click(".desk .recall-line"); await p.waitForTimeout(700); await shot(p, "laptop-week-nextday");
    await p.click(".desk .yt-row.open"); await p.waitForTimeout(300);
    await p.click(".desk .yt-row:has-text('Disco')"); await p.waitForTimeout(300); await shot(p, "laptop-week-nextday-disco");
  }
  if (data === "many") {
    await p.evaluate(() => { const s = document.querySelector(".desk .yt-scroll"); s.scrollTop = 220; }); await p.waitForTimeout(300);
    await shot(p, "laptop-many-scrolled");
    await p.click(".desk .yt-more"); await p.waitForTimeout(300);
    await p.evaluate(() => { const s = document.querySelector(".desk .yt-scroll"); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(300);
    await shot(p, "laptop-many-end");
  }
  await p.context().close();
}
// phone
for (const w of [390, 320]) {
  for (const data of w === 390 ? ["week", "one", "empty", "many"] : ["week", "many"]) {
    const p = await page(w, 844, `tdata=${data}&treset`);
    if (data === "week") { await shot(p, `phone${w}-closed-line`); await p.click(".phone .recall-line"); await p.waitForTimeout(700); }
    else await open(p, w);
    await shot(p, `phone${w}-${data}`);
    if (data === "week") {
      await p.click(".phone .yt-go"); await p.waitForTimeout(300); await shot(p, `phone${w}-week-reveal`);
      await p.click(".phone .yt-mark"); await p.waitForTimeout(400); await p.click(".phone .yt-skip"); await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, `phone${w}-week-done`);
    }
    if (data === "many") { await p.evaluate(() => window.scrollTo(0, 1400)); await p.waitForTimeout(300); await shot(p, `phone${w}-many-scrolled`); }
    await p.context().close();
  }
}
console.log(errors.length ? "ERRORS\n" + errors.join("\n") : "no page errors");
await b.close();
