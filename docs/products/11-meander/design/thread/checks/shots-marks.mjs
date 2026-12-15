// Critic r6 gap 1 (Y29): the rows after Partly, Not yet, and a "one more tomorrow" case, laptop 1440×900 and phone 390.
// node shots-marks.mjs http://localhost:3012 <outdir>
import { chromium } from "/Users/ante/Workplace/build-sprint/node_modules/.pnpm/playwright-core@1.64.1/node_modules/playwright-core/index.mjs";
const [BASE, OUT] = process.argv.slice(2);
const HIDE = "nextjs-portal { display: none !important; }";
const b = await chromium.launch({ channel: "chrome" });
const errors = [];
const page = async (w, q) => {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem("cleared")) { localStorage.clear(); sessionStorage.setItem("cleared", "1"); } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${q}: ${e.message}`));
  await p.goto(`${BASE}/?${q}`); await p.waitForTimeout(1500);
  return p;
};
const W = (w) => (w < 1024 ? ".phone" : ".desk");
const shot = async (p, name) => { await p.addStyleTag({ content: HIDE }); await p.mouse.move(5, 840); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}.png` }); console.log(name); };
const rowsText = (p, w) => p.locator(`${W(w)} .yt-scroll, ${W(w)} .yt`).first().innerText().catch(() => "");
for (const w of [1440, 390]) {
  const tag = w < 1024 ? "phone390" : "laptop";
  for (const [i, m] of [[1, "partly"], [2, "notyet"]]) {
    const p = await page(w, "tdata=week&treset");
    await p.click(`${W(w)} .recall-line`); await p.waitForTimeout(700);
    await p.click(`${W(w)} .yt-go`); await p.waitForTimeout(250);
    await p.locator(`${W(w)} .yt-mark`).nth(i).click(); await p.waitForTimeout(500);
    if (w < 1024) await p.evaluate(() => window.scrollTo(0, 0));
    await shot(p, `${tag}-week-${m}`);
    await p.context().close();
  }
  // look for a "one more tomorrow" row: mark both of the day's questions Got it, over the sequence days
  let found = false;
  for (const d of [0, 1, 2, 3, 4, 5, 6]) {
    if (found) break;
    for (const i of [0, 1, 2]) {
      const p = await page(w, `tdata=week&treset&tdays=${d}`);
      if (!(await p.locator(`${W(w)} .recall-line`).count())) { await p.context().close(); continue; }
      await p.click(`${W(w)} .recall-line`); await p.waitForTimeout(700);
      for (let k = 0; k < 2 && (await p.locator(`${W(w)} .yt-go`).count()); k++) {
        await p.click(`${W(w)} .yt-go`); await p.waitForTimeout(250);
        await p.locator(`${W(w)} .yt-mark`).nth(i).click(); await p.waitForTimeout(500);
        if ((await rowsText(p, w)).includes("one more tomorrow")) {
          await p.locator(W(w)).getByText("one more tomorrow").first().scrollIntoViewIfNeeded();
          await shot(p, `${tag}-one-more-tomorrow`); found = true; break;
        }
      }
      await p.context().close();
      if (found) break;
    }
  }
  if (!found) console.log(`${tag}: no "one more tomorrow" state found`);
}
console.log(errors.length ? "ERRORS\n" + errors.join("\n") : "no page errors");
await b.close();
