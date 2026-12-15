// Phase 8 slice 3 grader (data-evals, not the builder): "Songs you own" in the sandbox namespace only
// (/dev/own, own-sandbox). Drives Google Chrome (headless, WebGPU) over Playwright, phase by phase,
// and prints JSON. Records every request (method, URL, body bytes, and the body itself when it is
// small text) so E10 / H7 can list exactly what reaches the server. Never touches the owner's
// namespace ("own"). Run: PW=<playwright-core> USERDIR=<fresh profile> PORT=3027 node grade_slice3.mjs <phase>
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const PORT = process.env.PORT || 3027, BASE = `http://localhost:${PORT}`;
const phase = process.argv[2];
const OUT = process.env.OUT || `/tmp/slice3_${phase}.json`;
const ctx = await chromium.launchPersistentContext(process.env.USERDIR, {
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, viewport: { width: 1440, height: 900 },
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-webgpu", "--headless=new"],
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reqs = [];
ctx.on("request", (r) => { const b = r.postDataBuffer(); reqs.push({ t: Date.now(), method: r.method(), url: r.url().slice(0, 200), bytes: b ? b.length : 0, body: b && b.length < 4000 ? b.toString("utf8").slice(0, 4000) : b ? `<${b.length} bytes>` : null }); });
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.addInitScript(() => {
  window.__g = { long: [], loaf: [] };
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__g.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true }); } catch {}
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.blockingDuration > 0) window.__g.loaf.push([Math.round(e.startTime), Math.round(e.duration), Math.round(e.blockingDuration)]); })).observe({ type: "long-animation-frame", buffered: true }); } catch {}
});
const ev = (f, a) => page.evaluate(f, a);
const out = { phase, log: [] };
const log = (x) => { out.log.push(x); console.error(JSON.stringify(x).slice(0, 400)); };
const songs = () => ev(() => window.__sixamOwn.songs());
const byName = async (n) => (await songs()).find((s) => s.fileName === n);
async function untilKept(name, limitMs = 30 * 60 * 1000) {
  const t0 = Date.now(); let last = null;
  while (Date.now() - t0 < limitMs) {
    const s = await byName(name); const j = await ev(() => window.__sixamOwn.job());
    if (j && j.stage !== last) { log({ name, stage: j.stage, at: Date.now() - t0, ms: j.ms }); last = j.stage; }
    if (s && s.state !== "splitting") return { song: s, wallMs: Date.now() - t0, lastJob: j };
    await wait(500);
  }
  return null;
}
async function gotoOwn() { await page.goto(`${BASE}/dev/own`); await page.waitForFunction(() => !!window.__sixamOwn && !!window.__sixamOwnSandbox); }
const TEST = { aiff: "Chardonnay Sketch (test).aiff", mp3: "Sunday Riesling (test).mp3", wav: "Night Drive (6 min test).wav" };

if (phase === "add") {
  // Split the AIFF and MP3, then the 6-min WAV; while the WAV splits, play a loop in the AIFF song's
  // Lab (client-side navigation, so the job keeps running) and measure stutter there (E5).
  await gotoOwn();
  out.gpu = await ev(async () => { const a = await navigator.gpu?.requestAdapter(); return a ? `${a.info?.vendor}/${a.info?.architecture}` : "none"; });
  for (const k of ["aiff", "mp3"]) {
    const t0 = Date.now(); const r = await ev((n) => window.__sixamOwnSandbox.addTest(n), TEST[k]);
    const done = await untilKept(TEST[k]); out[k] = { add: r, ...done, totalWallMs: Date.now() - t0, files: await ev((id) => window.__sixamOwn.files(id), r.id) };
  }
  const r = await ev((n) => window.__sixamOwnSandbox.addTest(n), TEST.wav);
  out.wav = { add: r };
  // wait until the WAV's split is in the "parts" stage, then open the AIFF song's Lab client-side
  for (let i = 0; i < 600; i++) { const j = await ev(() => window.__sixamOwn.job()); if (j && (j.stage === "parts" || j.stage === "drums")) break; await wait(500); }
  const aiffId = out.aiff.add.id;
  await ev((id) => { const row = [...document.querySelectorAll('[role="row"]')].find((e) => e.textContent.includes("Chardonnay Sketch")); row?.click(); }, aiffId);
  await page.waitForFunction(() => !!window.__sixamOwnOpen, null, { timeout: 60000 }).catch(() => null);
  out.e5 = { open: await ev(() => window.__sixamOwnOpen ?? null), url: page.url() };
  await page.click('button[aria-label="Play"]').catch((e) => log({ playErr: String(e) }));
  await wait(1000);
  const lab = await ev(() => { const s = window.__sixamLab?.state(); return s ? { phase: s.phase, playing: s.playing } : null; });
  // loop bars 9-16 of the song (from memory, the stored parts)
  await ev(() => { const s = window.__sixamLab.state(); window.__sixamLab.setLoop(15360, 30720); });
  await wait(2000);
  const findT = `(() => { const el = document.querySelector('button[aria-label="Pause"],button[aria-label="Play"]'); const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$")); let f = el[k];
    while (f) { let h = f.memoizedState; while (h && typeof h === "object") { const c = h.memoizedState && h.memoizedState.current; if (c && typeof c.loopDrumPart === "function") return c; h = h.next; } f = f.return; } return null; })()`;
  const samp = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    samp.push(await ev(`(() => { const t = ${findT}; const c = t && t.live && t.live.ctx; const j = window.__sixamOwn ? null : null; return { now: performance.now(), ct: c ? c.currentTime : null, u: c && c.playbackStats ? c.playbackStats.underrunEvents : null, ud: c && c.playbackStats ? c.playbackStats.underrunDuration : null, loop: window.__sixamLab.state().loop, playing: window.__sixamLab.state().playing, runs: window.__sixamModelRuns ?? null, chip: (() => { const c = document.querySelector("[data-own-job]"); return c ? { text: c.textContent, pct: Number(c.querySelector("[aria-valuenow]")?.getAttribute("aria-valuenow")) } : null; })() }; })()`));
    await wait(1000);
  }
  out.e5 = { ...out.e5, lab, samples: samp, g: await ev(() => window.__g), drumSplit: await ev(() => window.__sixamLab.drumSplit()), aids: await ev(() => window.__sixamLab.aids?.()?.state ?? null) };
  // job progress during the test (the job module lives on in this page)
  // back to the list (client-side) and wait for the WAV
  await ev(() => history.back()); await page.waitForFunction(() => !!window.__sixamOwn, null, { timeout: 60000 });
  const doneWav = await untilKept(TEST.wav, 60 * 60 * 1000);
  out.wav = { ...out.wav, ...doneWav, files: await ev((id) => window.__sixamOwn.files(id), r.id) };
  out.stored = await ev(() => window.__sixamOwn.stored());
}

if (phase === "reopen") {
  // E9: reload, then open each kept song by URL: time to the Lab and model runs (0 expected).
  await gotoOwn();
  const list = await songs(); out.list = list;
  out.opens = {};
  for (const s of list) {
    await page.goto(`${BASE}/map?id=${encodeURIComponent(s.id)}&quiet=1`);
    await page.waitForFunction(() => !!window.__sixamOwnOpen, null, { timeout: 30000 }).catch(() => null);
    const o = await ev(() => ({ open: window.__sixamOwnOpen ?? null, nav: performance.getEntriesByType("navigation")[0]?.toJSON?.() ?? null }));
    // play, loop 8 bars, wait for the loop's drum parts and aids; model runs must stay 0
    await page.click('button[aria-label="Play"]').catch(() => null); await wait(1500);
    // (a production build has no __sixamLab: there it only plays 6 s and reads the model runs)
    await ev(() => window.__sixamLab?.setLoop(15360, 30720)); await wait(6000);
    o.after = await ev(() => ({ runs: window.__sixamModelRuns ?? null, playing: !!document.querySelector('button[aria-label="Pause"]'), drums: window.__sixamLab?.drumSplit() ?? null, aids: window.__sixamLab?.aids?.()?.state?.state ?? null, labels: window.__sixamLab?.labelsVisible?.() ?? null, loop: window.__sixamLab?.state().loop ?? null }));
    out.opens[s.fileName] = o;
  }
}

if (phase === "export") {
  // Grading copies (never the repo): slices of the stored parts, read straight from OPFS, written as
  // raw 16-bit stereo to $EXPORT/<song>/<part>.pcm. SEGS: JSON {fileName: [[fromFrame, toFrame, tag], ...]}.
  await gotoOwn();
  const segs = JSON.parse(process.env.SEGS);
  out.exported = [];
  for (const s of await songs()) {
    for (const [from, to, tag] of segs[s.fileName] ?? []) {
      for (const p of ["bass", "other", "vocals", "kick", "claps", "hats", "rest"]) {
        const b64 = await ev(async ([id, p, a, b]) => {
          const root = await navigator.storage.getDirectory(); const ns = await root.getDirectoryHandle("own-sandbox");
          const d = await ns.getDirectoryHandle(id.replace(/^own:(sb:)?/, "")); const f = await (await d.getFileHandle(`${p}.pcm`)).getFile();
          const u = new Uint8Array(await f.slice(a * 4, b === -1 ? f.size : b * 4).arrayBuffer()); let x = ""; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(x);
        }, [s.id, p, from, to]);
        const dir = `${process.env.EXPORT}/${s.fileName.replace(/[^A-Za-z0-9]+/g, "_")}/${tag}`; fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(`${dir}/${p}.pcm`, Buffer.from(b64, "base64"));
      }
      out.exported.push([s.fileName, tag]);
    }
  }
}

if (phase === "e6") {
  // E6 over the whole song, in the page: the seven stored parts summed against the file as the app
  // decodes it (browser decoder for WAV and MP3). Numbers only.
  await gotoOwn();
  out.e6 = {};
  for (const s of await songs()) {
    if (s.ext === "aiff") continue;
    out.e6[s.fileName] = await ev(async (id) => {
      const root = await navigator.storage.getDirectory(); const ns = await root.getDirectoryHandle("own-sandbox"); const d = await ns.getDirectoryHandle(id.replace(/^own:(sb:)?/, ""));
      const song = window.__sixamOwn.songs().find((x) => x.id === id);
      const src = await (await d.getFileHandle(`source.${song.ext}`)).getFile();
      const buf = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await src.arrayBuffer());
      const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
      const parts = {}; for (const p of ["bass", "other", "vocals", "kick", "claps", "hats", "rest"]) parts[p] = new Int16Array(await (await (await d.getFileHandle(`${p}.pcm`)).getFile()).arrayBuffer());
      const frames = parts.bass.length / 2;
      let e = 0, r = 0, eNoRest = 0, clip = {}; const drumsE = { all: 0, rest: 0 };
      for (const p in parts) { let c = 0; for (const v of parts[p]) if (v === 32767 || v === -32768) c++; clip[p] = c; }
      for (let i = 0; i < Math.min(n, frames); i++) for (let c = 0; c < 2; c++) {
        const x = c ? R[i] : L[i]; let sum = 0; for (const p in parts) sum += parts[p][2 * i + c] / 32768;
        const d1 = x - sum; e += d1 * d1; r += x * x;
        const rr = parts.rest[2 * i + c] / 32768; eNoRest += (d1 + rr) * (d1 + rr);
        const dr = (parts.kick[2 * i + c] + parts.claps[2 * i + c] + parts.hats[2 * i + c]) / 32768 + rr; drumsE.all += dr * dr; drumsE.rest += rr * rr;
      }
      const db = (v, w) => Math.round(10 * Math.log10(v / w + 1e-30) * 10) / 10;
      return { decodedFrames: n, storedFrames: frames, sevenVsFileDb: db(e, r), withoutRestDb: db(eNoRest, r), restVsDrumsDb: db(drumsE.rest, drumsE.all), clippedSamples: clip };
    }, s.id);
  }
}

if (phase === "states") {
  // Cancel, Remove, stopped (page closed mid-split), parts gone; bytes in the list vs OPFS vs estimate.
  await gotoOwn();
  const st = async () => ev(() => window.__sixamOwn.stored());
  out.before = await st();
  const mp3 = await byName(TEST.mp3);
  // Remove the MP3 song (kept) and check its folder is gone
  await ev((id) => window.__sixamOwn.remove(id), mp3.id); await wait(1000);
  out.remove = { files: await ev((id) => window.__sixamOwn.files(id), mp3.id), listed: !!(await byName(TEST.mp3)), stored: await st() };
  // Add it again and Cancel mid-split (in the parts stage)
  const r = await ev((n) => window.__sixamOwnSandbox.addTest(n), TEST.mp3);
  for (let i = 0; i < 600; i++) { const j = await ev(() => window.__sixamOwn.job()); if (j && j.stage === "drums") break; await wait(250); }
  out.cancelAt = await ev(() => window.__sixamOwn.job());
  out.cancelFilesBefore = await ev((id) => window.__sixamOwn.files(id), r.id);
  // Cancel as the owner does: the job chip's button (Lab pages) or, on All tracks since U10, the row's own Cancel.
  out.cancelVia = await ev(() => { const b = document.querySelector("[data-own-job] button") ?? [...document.querySelectorAll('[role="row"] button')].find((x) => x.textContent.trim() === "Cancel"); if (!b) return null; b.click(); return b.closest("[data-own-job]") ? "chip" : "row"; });
  await wait(3000);
  out.cancel = { files: await ev((id) => window.__sixamOwn.files(id), r.id), listed: !!(await byName(TEST.mp3)), job: await ev(() => window.__sixamOwn.job()), stored: await st() };
  // Add again and reload mid-split: "stopped"
  const r2 = await ev((n) => window.__sixamOwnSandbox.addTest(n), TEST.mp3);
  for (let i = 0; i < 600; i++) { const j = await ev(() => window.__sixamOwn.job()); if (j && j.stage === "parts") break; await wait(250); }
  await wait(3000);
  await gotoOwn(); await wait(2000);
  out.stopped = { song: await byName(TEST.mp3), files: await ev((id) => window.__sixamOwn.files(id), r2.id), rowText: await ev(() => [...document.querySelectorAll('[role="row"]')].map((e) => e.textContent).find((t) => t.includes("Sunday Riesling")) ?? null) };
  // Split again from the kept copy
  await ev((id) => window.__sixamOwn.splitAgain(id), r2.id);
  const again = await untilKept(TEST.mp3);
  out.splitAgain = { state: again?.song.state, wallMs: again?.wallMs, files: await ev((id) => window.__sixamOwn.files(id), r2.id) };
  // Parts gone: delete one part file, then open the Lab
  await ev(async (id) => { const root = await navigator.storage.getDirectory(); const d = await (await root.getDirectoryHandle("own-sandbox")).getDirectoryHandle(id.replace(/^own:(sb:)?/, "")); await d.removeEntry("kick.pcm"); }, r2.id);
  await gotoOwn(); await wait(1500);
  out.gone = { song: await byName(TEST.mp3), rowText: await ev(() => [...document.querySelectorAll('[role="row"]')].map((e) => e.textContent).find((t) => t.includes("Sunday Riesling")) ?? null) };
  await page.goto(`${BASE}/map?id=${encodeURIComponent(r2.id)}`); await wait(3000);
  out.gone.lab = await ev(() => document.body.innerText.slice(0, 600));
  out.after = await (async () => { await gotoOwn(); return st(); })();
}

if (phase === "decode") {
  // MP3 / WAV decode correctness: the bytes the app kept (source.<ext>), decoded the way the app
  // decodes them (OfflineAudioContext at 44.1 kHz), exported as float32 for comparison with the source.
  await gotoOwn();
  out.decoded = {};
  for (const s of await songs()) {
    if (s.ext === "aiff") continue;
    const b64 = await ev(async (id) => {
      const root = await navigator.storage.getDirectory(); const d = await (await root.getDirectoryHandle("own-sandbox")).getDirectoryHandle(id.replace(/^own:(sb:)?/, ""));
      const song = window.__sixamOwn.songs().find((x) => x.id === id);
      const buf = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await (await (await d.getFileHandle(`source.${song.ext}`)).getFile()).arrayBuffer());
      const L = buf.getChannelData(0), R = buf.getChannelData(1), a = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { a[2 * i] = L[i]; a[2 * i + 1] = R[i]; }
      const u = new Uint8Array(a.buffer); let x = ""; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(x);
    }, s.id);
    const f = `${process.env.EXPORT}/${s.fileName.replace(/[^A-Za-z0-9]+/g, "_")}.decoded.f32`; fs.writeFileSync(f, Buffer.from(b64, "base64")); out.decoded[s.fileName] = f;
  }
}

if (phase === "server") {
  // E10 / H7: with the sandbox code set (test-code; this server has no keys), use an owned song the
  // way the owner would (open its Lab, play a loop, solo parts, then its rebuild) and keep every
  // request body. The scratch server has no ANTHROPIC / Supabase keys: nothing paid can run.
  await gotoOwn();
  await ev(() => localStorage.setItem("07-six-am:code", JSON.stringify("test-code")));
  const s = (await songs()).find((x) => x.state === "kept" && x.ext === "wav");
  out.song = { id: s.id, fileName: s.fileName };
  await page.goto(`${BASE}/map?id=${encodeURIComponent(s.id)}`);
  await page.waitForFunction(() => !!window.__sixamOwnOpen, null, { timeout: 30000 });
  await page.click('button[aria-label="Play"]').catch(() => null); await wait(1500);
  await ev(() => window.__sixamLab.setLoop(15360, 30720)); await wait(5000);
  out.labText = await ev(() => document.body.innerText.slice(0, 1500));
  await page.goto(`${BASE}/?rebuild=${encodeURIComponent(s.id)}`); await wait(8000);
  out.rebuildText = await ev(() => document.body.innerText.slice(0, 800));
  await page.goto(`${BASE}/dev/own`); await wait(1500);
}
out.requests = reqs;
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
await ctx.close();
