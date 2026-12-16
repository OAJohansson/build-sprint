// Phase 8 slice 1 grader (data-evals): E8 (Make's Original plays the row's own part, H4) and H2's
// solo / mute in Listen, measured with the Lab's own probe (correlation of what is heard with each
// looped part). Numbers only; no audio leaves the page. Run: PW=<playwright-core> node slice1_make.mjs <loop> [extra query]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const [loop, extra = ""] = process.argv.slice(2);
const opts = { executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-webgpu", "--headless=new"], viewport: { width: 1440, height: 900 } };
const ctx = await chromium.launchPersistentContext(process.env.USERDIR, opts);
const page = await ctx.newPage();
const out = { loop, before: null, rows: {}, bass: null, listen: {} };
const lab = (fn, ...a) => page.evaluate(fn, ...a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 600000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await lab(f)) return true; await wait(200); } return false; };

// E8: Make, drums family.
await page.goto(`http://localhost:${process.env.PORT || 3007}/dev/drums-apart?loop=${loop}&quiet=1&mode=make&make=drums${extra}`);
await page.waitForSelector('button[aria-label="Play"]');
await page.click('button[aria-label="Play"]');
await until(() => window.__sixamLab?.drumSplit()?.state === "splitting");
await lab(() => { const d = window.__sixamLab.drumsDo; d.open("kick"); d.ab("a"); });
await wait(400);
out.before = { original: await lab(() => window.__sixamLab.drums()?.original), labels: (await lab(() => window.__sixamLab.labels())).filter((x) => x.startsWith("A ·")), probe: await lab(() => window.__sixamLab.probe(1.5)), state: await lab(() => window.__sixamLab.drumSplit()?.state) };
await until(() => window.__sixamLab.drumSplit()?.state === "ready");
// First pass: each row with its default "Bass playing" (never touched), then bed off and on.
for (const row of ["kick", "clap", "hat", "ohat", "perc", "ride"]) {
  await lab((r) => { const d = window.__sixamLab.drumsDo; d.open(r); d.ab("a"); }, row);
  await wait(400);
  out.rows[`${row}@default`] = { original: await lab(() => window.__sixamLab.drums()?.original), bed: await lab(() => [...document.querySelectorAll("button")].find((b) => /^Bass playing/.test(b.innerText))?.innerText ?? null), probe: await lab(() => window.__sixamLab.probe(1.5)) };
}
for (const bed of [false, true]) for (const row of ["kick", "clap", "hat", "ohat", "perc", "ride"]) {
  await lab(([r, b]) => { const d = window.__sixamLab.drumsDo; d.open(r); d.ab("a"); d.bed(b); }, [row, bed]);
  await wait(400);
  out.rows[`${row}${bed ? "+bass" : ""}`] = { original: await lab(() => window.__sixamLab.drums()?.original), label: (await lab(() => window.__sixamLab.labels())).filter((x) => x.startsWith("A ·")), probe: await lab(() => window.__sixamLab.probe(1.5)), levels: await lab(() => window.__sixamLab.drumLevels()) };
}
// Final grade: "Hear whole kit" (the real button): A must play the whole drums part on every row, then off again.
await lab((b) => { const d = window.__sixamLab.drumsDo; d.open("kick"); d.ab("a"); d.bed(false); }); await wait(300);
await lab(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hear whole kit").click()); await wait(300);
for (const row of ["kick", "clap", "hat"]) {
  await lab((r) => { const d = window.__sixamLab.drumsDo; d.open(r); d.ab("a"); }, row); await wait(400);
  out.rows[`${row}@wholekit`] = { pressed: await lab(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hear whole kit")?.getAttribute("aria-pressed")), label: (await lab(() => window.__sixamLab.labels())).filter((x) => x.startsWith("A ·")), probe: await lab(() => window.__sixamLab.probe(1.5)) };
}
await lab(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hear whole kit").click()); await wait(400);
out.rows["hat@wholekit-off"] = { label: (await lab(() => window.__sixamLab.labels())).filter((x) => x.startsWith("A ·")), probe: await lab(() => window.__sixamLab.probe(1.5)) };
await lab(() => window.__sixamLab.setFamily("bass")); await wait(600);
out.bass = { probe: await lab(() => window.__sixamLab.probe(1.5)) };
await page.close();

// H2: Listen, solo and mute each drum part (and Drums whole) by clicking the lane buttons.
const p2 = await ctx.newPage();
await p2.goto(`http://localhost:${process.env.PORT || 3007}/dev/drums-apart?loop=${loop}&quiet=1${extra}`);
await p2.waitForSelector('button[aria-label="Play"]');
await p2.click('button[aria-label="Play"]');
const lab2 = (fn, ...a) => p2.evaluate(fn, ...a);
const t0 = Date.now(); while (Date.now() - t0 < 600000 && (await lab2(() => window.__sixamLab?.drumSplit()?.state)) !== "ready") await wait(200);
await wait(300);
out.listen.all = await lab2(() => window.__sixamLab.probe(1.5));
const names = { kick: "Kick", claps: "Claps & snares", hats: "Hats & shakers", drums: "Drums" };
for (const [k, n] of Object.entries(names)) {
  await p2.$eval(`button[aria-label="Hear only ${n}"]`, (el) => el.click()); await wait(400);
  out.listen[`only ${k}`] = { probe: await lab2(() => window.__sixamLab.probe(1.5)), levels: await lab2(() => window.__sixamLab.drumLevels()), chip: await lab2(() => document.body.innerText.match(/Hearing[^\n]*/)?.[0] ?? null) };
  await p2.$eval(`button[aria-label="Hear only ${n}"]`, (el) => el.click()); await wait(300);
}
for (const [k, n] of Object.entries(names).slice(0, 3)) {
  await p2.$eval(`button[aria-label="Mute ${n}"]`, (el) => el.click()); await wait(400);
  out.listen[`mute ${k}`] = { probe: await lab2(() => window.__sixamLab.probe(1.5)), levels: await lab2(() => window.__sixamLab.drumLevels()) };
  await p2.$eval(`button[aria-label="Mute ${n}"]`, (el) => el.click()); await wait(300);
}
console.log(JSON.stringify(out));
await ctx.close();
