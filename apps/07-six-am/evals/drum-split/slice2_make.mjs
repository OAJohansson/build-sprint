// Phase 8 slice 2 grader (data-evals): E8 for Melody / FX (A plays the chosen view), Listen's aid
// solos (H3), and the words on screen (E15). Numbers and words only. Run:
// PW=<playwright-core> USERDIR=<profile> PORT=3027 node slice2_make.mjs <loop>
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const [loop] = process.argv.slice(2);
const PORT = process.env.PORT || 3027;
const ctx = await chromium.launchPersistentContext(process.env.USERDIR, { executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-webgpu", "--headless=new"], viewport: { width: 1440, height: 900 } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEWS = ["whole", "held", "struck", "centre", "wide", "low", "mid", "high"];
const out = { loop, make: {}, listen: {}, words: {} };
async function open(q) {
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/dev/drums-apart?loop=${loop}&quiet=1${q}`);
  await page.waitForSelector('button[aria-label="Play"]');
  await page.click('button[aria-label="Play"]');
  const ev = (f, a) => page.evaluate(f, a);
  let early = null;
  for (let i = 0; i < 3000; i++) {
    const s = await ev(() => window.__sixamLab?.aids?.()?.state?.state ?? null);
    if (s === "splitting" && !early) early = { aids: await ev(() => window.__sixamLab.aids()), a: (await ev(() => window.__sixamLab.labelsVisible())).filter((x) => x.startsWith("A ·")) };
    if (s === "ready" && (await ev(() => window.__sixamLab.drumSplit()?.state)) === "ready") break;
    await wait(100);
  }
  return { page, ev, early };
}
for (const fam of ["melody", "fx"]) {
  const { page, ev, early } = await open(`&mode=make&make=${fam}`);
  out.make[fam] = { early, views: {} };
  // before any view is picked: what A plays with the defaults
  out.make[fam].defaultA = { words: (await ev(() => window.__sixamLab.labelsVisible())).filter((x) => x.startsWith("A ·")), probe: await ev(() => window.__sixamLab.probe(1.5)) };
  out.make[fam].abAtStart = await ev((f) => (f === "melody" ? window.__sixamLab.melody?.() : window.__sixamLab.fx?.())?.ab ?? null, fam);
  for (const bed of [null, false]) for (const v of VIEWS) {
    await ev(([f, b]) => { const d = f === "melody" ? window.__sixamLab.melodyDo : window.__sixamLab.fxDo; d.ab("a"); if (b !== null) d.bed(b); }, [fam, bed]);
    await ev((x) => window.__sixamLab.aidsDo.view(x), v); await wait(500);
    out.make[fam].views[`${v}${bed === null ? "" : "@bedoff"}`] = { bedNow: await ev((f) => (f === "melody" ? window.__sixamLab.melody?.() : window.__sixamLab.fx?.())?.bed ?? null, fam), a: (await ev(() => window.__sixamLab.labelsVisible())).filter((x) => x.startsWith("A ·")), hook: await ev(() => { const a = window.__sixamLab.aids(); return { viewPlays: a.viewPlays, plays: a.plays }; }), probe: await ev(() => window.__sixamLab.probe(1.5)) };
  }
  // the menu's words
  await page.$eval('button[aria-label="What A plays"]', (el) => el.click()); await wait(300);
  out.words[`${fam} menu`] = await ev(() => document.querySelector('[role="menu"]')?.innerText ?? null);
  await page.close();
}
{
  const { page, ev } = await open("");
  out.words.listen = await ev(() => window.__sixamLab.labelsVisible());
  out.words.tips = await ev(() => [...document.querySelectorAll('[role="tooltip"]')].map((e) => e.textContent).filter(Boolean));
  for (const [aid, names] of [["held", ["Held", "Struck"]], ["stereo", ["Centre", "Wide"]], ["bands", ["Low", "Mid", "High"]]]) {
    await ev((a) => window.__sixamLab.aidsDo.aid(a), aid); await wait(500);
    out.words[`listen ${aid}`] = await ev(() => window.__sixamLab.labelsVisible());
    for (const n of names) {
      const sel = `button[aria-label="Hear only ${n}"]`;
      const ok = await page.$(sel);
      if (!ok) { out.listen[n] = "no button"; continue; }
      await page.$eval(sel, (el) => el.click()); await wait(500);
      out.listen[n] = { probe: await ev(() => window.__sixamLab.probe(1.5)), plays: await ev(() => window.__sixamLab.aids().plays) };
      await page.$eval(sel, (el) => el.click()); await wait(300);
    }
  }
  out.words.body = (await ev(() => document.body.innerText)).match(/.*(lead|the pad|Listening aid|guide).*/gi);
  await page.close();
}
console.log(JSON.stringify(out));
await ctx.close();
