// Phase 8 slice 1 grader (data-evals, not the builder): drives /dev/drums-apart in Google Chrome
// (headless=new, WebGPU on Metal) and records the app's own drum split per loop. Writes the parts
// it reads from the page's memory as WAVs under $SPIKE_DIR/out/<loop>/app/<tag>/ (never the repo)
// and a JSON of numbers to $OUT. Grading only: the parts are read through React's fiber tree from
// the Lab's LabTransport (loopDrumPart), since the page exposes numbers, not audio.
// Run: PW=<path to playwright-core> node slice1_browser.mjs <loop> [query] [tag]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const SPIKE = process.env.SPIKE_DIR || path.join(os.homedir(), "sixam-spike");
const [loop, query = "", tag = "default"] = process.argv.slice(2);
const OUT = process.env.OUT || path.join(SPIKE, "out", loop, "app", tag, "run.json");
const args = ["--autoplay-policy=no-user-gesture-required", "--mute-audio", ...(process.env.NOGPU ? ["--disable-webgpu", "--disable-gpu"] : ["--enable-unsafe-webgpu"])];
const opts = { executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: [...args, "--headless=new"] };
// USERDIR: a persistent scratch profile, so a second run finds the drum model in Cache Storage (warm).
const ctx = process.env.USERDIR ? await chromium.launchPersistentContext(process.env.USERDIR, { ...opts, viewport: { width: 1440, height: 900 } }) : await (await chromium.launch(opts)).newContext({ viewport: { width: 1440, height: 900 } });
const browser = { close: () => ctx.close().then(() => ctx.browser()?.close()) };
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => { const b = r.postDataBuffer(); reqs.push({ url: r.url().slice(0, 160), method: r.method(), bodyBytes: b ? b.length : 0, type: r.resourceType() }); });
ctx.on("request", () => {});
const logs = [];
page.on("console", (m) => { if (logs.length < 200) logs.push(m.type() + ": " + m.text().slice(0, 300)); });
page.on("pageerror", (e) => logs.push("pageerror: " + e.message));
await page.addInitScript(() => {
  // E5: main-thread stalls (long tasks, rAF gaps) and the audio clock while the split runs.
  window.__g = { long: [], gaps: [], clock: [], loaf: [] };
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__g.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true }); } catch {}
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.duration > 50) window.__g.loaf.push({ t: Math.round(e.startTime), d: Math.round(e.duration), block: Math.round(e.blockingDuration || 0), scripts: (e.scripts || []).filter((x) => x.duration > 5).map((x) => ({ d: Math.round(x.duration), inv: x.invoker, fn: x.sourceFunctionName, src: (x.sourceURL || "").split("/").pop().slice(0, 80), type: x.invokerType })) }); })).observe({ type: "long-animation-frame", buffered: true }); } catch {}
  let last = 0; const f = (t) => { if (last && t - last > 50) window.__g.gaps.push([Math.round(t), Math.round(t - last)]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
});
const url = `http://localhost:${process.env.PORT || 3007}/dev/drums-apart?loop=${loop}&${query}`;
await page.goto(url, { waitUntil: "load" });
const gpu = await page.evaluate(async () => { if (!navigator.gpu) return "no navigator.gpu"; const a = await navigator.gpu.requestAdapter(); if (!a) return "no adapter"; const i = a.info || {}; return `${i.vendor}/${i.architecture}`; });
await page.waitForSelector('button[aria-label="Play"]');
const t0 = Date.now();
await page.click('button[aria-label="Play"]');
// Audio clock vs wall clock while everything runs: a stall of the audio thread shows as currentTime falling behind.
const findT = `(() => { const el = document.querySelector('button[aria-label="Pause"],button[aria-label="Play"]'); const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$")); let f = el[k];
  while (f) { let h = f.memoizedState; while (h && typeof h === "object") { const c = h.memoizedState && h.memoizedState.current; if (c && typeof c.loopDrumPart === "function") return c; h = h.next; } f = f.return; } return null; })()`;
const samples = [];
let st = null, inMem = null, readyAt = null;
const deadline = Date.now() + 15 * 60 * 1000;
while (Date.now() < deadline) {
  const s = await page.evaluate(`(() => { const t = ${findT}; const l = window.__sixamLab; const ctx = t && t.live && t.live.ctx; return { d: l && l.drumSplit(), st: l && l.state(), ct: ctx ? ctx.currentTime : null, now: performance.now(), stats: ctx && ctx.playbackStats ? { u: ctx.playbackStats.underrunEvents, ud: ctx.playbackStats.underrunDuration } : null, lbl: l ? l.labels() : [] }; })()`).catch((e) => ({ err: String(e) }));
  samples.push({ w: Date.now() - t0, ...s, lbl: undefined, d: s.d && { state: s.d.state, progress: s.d.progress, method: s.d.method, download: s.d.download, etaS: s.d.etaS }, st: s.st ? { phase: s.st.phase, playing: s.st.playing, loop: s.st.loop && s.st.loop.state, localPrep: s.st.localPrep, aids: s.st.aids || null } : null });
  if (s.d && !inMem) inMem = Date.now() - t0;
  if (s.d && (s.d.state === "ready" || s.d.state === "error") && (!process.env.AIDS || (s.st && s.st.aids && s.st.aids.state !== "splitting"))) { st = s; readyAt = Date.now() - t0; break; }
  await new Promise((r) => setTimeout(r, 250));
}
// 3 s more of playback after the swap (the hand-over moment).
for (let i = 0; i < 12; i++) { const s = await page.evaluate(`(() => { const t = ${findT}; const ctx = t && t.live && t.live.ctx; return { ct: ctx ? ctx.currentTime : null, now: performance.now(), stats: ctx && ctx.playbackStats ? { u: ctx.playbackStats.underrunEvents, ud: ctx.playbackStats.underrunDuration } : null }; })()`); samples.push({ w: Date.now() - t0, ...s }); await new Promise((r) => setTimeout(r, 250)); }
const res = { loop, query, tag, gpu, url, inMemWallMs: inMem, readyWallMs: readyAt, final: st && st.d, labels: st && st.lbl };
res.sum = await page.evaluate(() => window.__sixamLab.drumSum());
res.aids = await page.evaluate(() => (window.__sixamLab.aids ? window.__sixamLab.aids() : null));
res.st = await page.evaluate(() => window.__sixamLab.state().aids);
res.levelsOut = await page.evaluate(() => window.__sixamLab.drumLevels());
res.probeAll = await page.evaluate(() => window.__sixamLab.probe(2));
res.g = await page.evaluate(() => window.__g);
if (query.includes("drums=spike")) res.e4 = await page.evaluate(() => window.__drumsApart.e4());
// Export the parts (grading only, to the spike folder).
if (!process.env.NOEXPORT && st && st.d && st.d.state === "ready") {
  const dir = path.dirname(OUT); fs.mkdirSync(dir, { recursive: true });
  const AIDP = process.env.AIDS ? ["held", "struck", "centre", "wide", "low", "mid", "high"] : [];
  for (const p of ["drums", "kick", "claps", "hats", "rest", "bass", "other", "vocals", ...AIDP]) {
    const b64 = await page.evaluate(`(() => { const t = ${findT}; const l = t.loopS; const idx = { drums: 0, bass: 1, other: 2, vocals: 3 };
      let L, R; if ("${p}" in idx) { const b = l.audio[idx["${p}"]]; L = b.getChannelData(0); R = b.getChannelData(1); } else { const x = ${JSON.stringify(AIDP)}.includes("${p}") ? t.loopAidPart("${p}") : t.loopDrumPart("${p}"); L = x.left; R = x.right; }
      const n = L.length, a = new Float32Array(2 * n); for (let i = 0; i < n; i++) { a[2 * i] = L[i]; a[2 * i + 1] = R[i]; }
      const u = new Uint8Array(a.buffer); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); })()`);
    const data = Buffer.from(b64, "base64");
    const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
    fs.writeFileSync(path.join(dir, `${p}.wav`), Buffer.concat([h, data]));
  }
}
res.samples = samples; res.requests = reqs; res.logs = logs;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ loop, tag, gpu, inMem, readyAt, final: st && st.d && { ...st.d }, sum: res.sum, e4: res.e4, labels: res.labels, long: res.g.long.length, gaps: res.g.gaps.length, reqs: reqs.length }, null, 0));
await browser.close();
