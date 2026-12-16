// Final grade (data-evals): Save in Make on a /dev test loop, with the loop's key and with &key=none.
// Sandbox code "test-code" on a server without ACCESS_CODE / Supabase keys (in-memory store). Records
// every non-GET request body (E10: numbers and words only, never audio) and the words Save shows.
// Run: PW=<playwright-core> USERDIR=<profile> PORT=3027 node save_check.mjs <loop> <family drums|bass> [key=none]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const [loop, fam = "drums", keyQ = ""] = process.argv.slice(2);
const BASE = `http://localhost:${process.env.PORT || 3027}`;
const ctx = await chromium.launchPersistentContext(process.env.USERDIR, { executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, viewport: { width: 1440, height: 900 }, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-webgpu", "--headless=new"] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reqs = [];
ctx.on("request", (r) => { if (r.method() === "GET") return; const b = r.postDataBuffer(); reqs.push({ method: r.method(), url: r.url(), bytes: b ? b.length : 0, body: b ? b.toString("utf8").slice(0, 3000) : null }); });
const responses = [];
ctx.on("response", (r) => { if (r.request().method() !== "GET") responses.push({ url: r.url(), status: r.status() }); });
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(`${BASE}/dev/own`);
await page.evaluate(() => localStorage.setItem("07-six-am:code", JSON.stringify("test-code")));
const q = `loop=${loop}&quiet=1&mode=make${fam === "bass" ? "" : `&make=${fam}`}${keyQ ? `&${keyQ}` : ""}`;
await page.goto(`${BASE}/dev/drums-apart?${q}`);
await page.waitForSelector('button[aria-label="Play"]');
await page.click('button[aria-label="Play"]');
const out = { loop, fam, keyQ };
const btn = () => page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(Save |Saving|Saved)/.test(x.textContent.trim())); return b ? { text: b.textContent.trim(), disabled: b.disabled } : null; });
for (let i = 0; i < 400; i++) { const b = await btn(); if (b && !b.disabled) break; await wait(250); }
out.before = await btn();
out.why = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent.trim()).filter(Boolean));
if (out.before && !out.before.disabled) {
  await page.evaluate(() => [...document.querySelectorAll("button")].find((x) => /^Save /.test(x.textContent.trim())).click());
  for (let i = 0; i < 40; i++) { const b = await btn(); if (b && b.text !== "Saving…" && !/^Save /.test(b.text)) break; await wait(250); }
}
await wait(1000);
out.after = await btn();
out.whyAfter = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent.trim()).filter(Boolean));
out.requests = reqs; out.responses = responses;
console.log(JSON.stringify(out));
await ctx.close();
