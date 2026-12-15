// Songs you own (Phase 8 slice 3, H6): split a chosen file once, in the background, and keep it.
// One job at a time (more files wait in line). It lives in this page's memory, so it carries on
// while you move between All tracks and a song's Lab (client-side navigation); a closed or reloaded
// page stops it, and the song then offers "Split again" from its kept copy.
// Steps: keep a copy of the file → decode → tempo, key and map (Ears on four snippets, the map's
// frame features over the whole file, in workers) → htdemucs over the whole song (4 parts) → the
// drum split over the whole drums part → song.json. Parts are written to OPFS as they come, so
// memory holds the decoded file plus one window, never the whole split.
import { resampleTo16k } from "@/lib/ears/capture";
import { EarsClient } from "@/lib/ears/ears-client";
import { toAnalysis, type EarsAnalysis } from "@/lib/ears/results";
import { snippetPlan } from "@/lib/ears/snippets";
import type { EarsResult } from "@/lib/ears/types";
import { BarLevels } from "@/lib/lab/activity";
import { ChordCells } from "@/lib/lab/chords";
import { DrumSplitter } from "@/lib/lab/drumsplit-client";
import { Separator } from "@/lib/lab/separator-client";
import { buildMap } from "@/lib/map/build";
import type { TrackMap } from "@/lib/map/types";
import { decodeAudioFile } from "./decode";
import { foregroundBusy } from "./foreground";
import type { FramesReq, FramesRes } from "./frames.worker";
import { etaText, formatSize, jobProgress, partBytes, type Stage } from "./size";
import {
  dropSong, fileKey, measureSong, nsOf, ownId, patchSong, putSong, readSongs, removeSongFiles, songById, songDir, sourceFile, toPcm16, writeJson, readPart,
  type OwnNs, type OwnSong, type OwnSongData,
} from "./store";

const RATE = 44100;
/** htdemucs's window (separator.worker.ts WINDOW); a 1 s guard each side, a 30 ms crossfade between windows. */
const WINDOW = 343980;
const GUARD = RATE, FADE = Math.round(0.03 * RATE);
/** The drum split's chunk: 30 s plus a 1 s guard each side (the loop-sized input it was tuned on). */
const DRUM_CHUNK = 30 * RATE;
export const ACCEPT = ".mp3,.wav,.aif,.aiff,.aifc,audio/mpeg,audio/wav,audio/x-wav,audio/aiff,audio/x-aiff";
const EXT_OK = /\.(mp3|wav|aiff?|aifc)$/i;

export type JobState = {
  id: string;
  name: string;
  stage: Stage;
  progress: number;
  /** "2 min left" (null until there is a speed). */
  left: string | null;
  startedAt: number;
  /** ms each finished stage took (graders). */
  ms: Partial<Record<Stage, number>>;
  /** While a song plays in the Lab, the split gives way (no stutter there). */
  yielding: boolean;
};

// shortcut: the job lives in this page's memory; a closed or reloaded page stops it and "Split again" starts over (no resume). Move it into a SharedWorker / resume from the last window if long songs make that hurt.
// shortcut: giving way to a live Lab is a fixed duty cycle (wait 2× each window); not yet measured against a streamed song playing (U-test with the Deck).
type Running = { state: JobState; abort: AbortController; ns: OwnNs };
let running: Running | null = null;
const queue: { ns: OwnNs; id: string }[] = [];
const listeners = new Set<() => void>();
let snapshot: JobState | null = null;
const emit = () => { snapshot = running ? { ...running.state } : null; listeners.forEach((f) => f()); };
export const subscribeJob = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getJob = () => snapshot;
export const runningId = () => running?.state.id ?? null;
export const queuedIds = () => queue.map((q) => q.id);

class Cancelled extends Error {}
class TooShort extends Error {}
/** U10-2: the shortest file Six AM splits. */
export const MIN_SECONDS = 10;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stemOf = (name: string) => name.replace(/\.[^.]+$/, "");

/**
 * Adds a chosen or dropped file: a copy is kept in this browser and the split starts (or waits for
 * the one running). The same file again finds the song already kept. Never uploads anything.
 */
export async function addOwnFile(ns: OwnNs, file: File): Promise<{ id: string; existing: boolean; error?: string }> {
  if (!EXT_OK.test(file.name)) return { id: "", existing: false, error: "Six AM takes MP3, WAV and AIFF files." };
  const id = ownId(ns, fileKey(file));
  const had = readSongs(ns).find((s) => s.id === id);
  if (had && (had.state === "kept" || had.state === "splitting" || running?.state.id === id)) return { id, existing: true };
  void navigator.storage.persist?.().catch(() => false); // ask the browser not to evict the parts
  const ext = (file.name.match(/\.([^.]+)$/)?.[1] ?? "wav").toLowerCase();
  const song: OwnSong = {
    id, name: stemOf(file.name), fileName: file.name, fileBytes: file.size, ext, addedAt: new Date().toISOString(),
    state: "splitting", durationSec: 0, bytes: 0, row: had?.row ?? null,
  };
  putSong(ns, song);
  // The owner's own copy, kept first so the split can always be started again from it.
  try {
    const dir = (await songDir(id, true))!;
    const w = await (await dir.getFileHandle(`source.${ext}`, { create: true })).createWritable();
    await file.stream().pipeTo(w);
    patchSong(ns, id, { bytes: file.size });
  } catch (e) {
    await removeSongFiles(id);
    dropSong(ns, id);
    return { id, existing: false, error: `Couldn't keep a copy on this computer: ${e instanceof Error ? e.message : String(e)}` };
  }
  enqueue(ns, id);
  return { id, existing: false };
}

/** A stopped song, one that failed, or one whose parts are gone: split again from the kept copy. */
export function splitAgain(id: string) {
  const ns = nsOf(id);
  if (running?.state.id === id || queue.some((q) => q.id === id)) return;
  patchSong(ns, id, { state: "splitting", error: undefined });
  enqueue(ns, id);
}

/** Cancel the running split (its parts are deleted) or take a waiting song out of the line. */
export function cancelJob(id?: string) {
  if (id && running?.state.id !== id) {
    const i = queue.findIndex((q) => q.id === id);
    if (i >= 0) { queue.splice(i, 1); const ns = nsOf(id); void removeSongFiles(id).then(() => dropSong(ns, id)); }
    return;
  }
  running?.abort.abort();
}

function enqueue(ns: OwnNs, id: string) {
  queue.push({ ns, id });
  if (!running) void next();
}

async function next() {
  const q = queue.shift();
  if (!q) return;
  const song = songById(q.id);
  if (!song) return next();
  running = { ns: q.ns, abort: new AbortController(), state: { id: q.id, name: song.fileName, stage: "copy", progress: 0, left: null, startedAt: performance.now(), ms: {}, yielding: false } };
  emit();
  try {
    await run(running);
  } catch (e) {
    const ns = q.ns;
    if (e instanceof Cancelled) {
      await removeSongFiles(q.id);
      dropSong(ns, q.id);
    } else if (e instanceof TooShort) {
      // Nothing to split again: the kept copy goes too; the row says why and offers Remove only.
      await removeSongFiles(q.id);
      patchSong(ns, q.id, { state: "failed", error: "short", bytes: 0 });
    } else {
      // The parts made so far are deleted; the kept copy stays for "Split again".
      await removePartsOnly(q.id);
      patchSong(ns, q.id, { state: "failed", error: e instanceof Error ? e.message : String(e), bytes: await measureSong(q.id) });
    }
  } finally {
    running = null;
    emit();
    void next();
  }
}

async function removePartsOnly(id: string) {
  const dir = await songDir(id);
  if (!dir) return;
  for (const n of ["drums.pcm", "bass.pcm", "other.pcm", "vocals.pcm", "kick.pcm", "claps.pcm", "hats.pcm", "rest.pcm", "song.json"]) await dir.removeEntry(n).catch(() => {});
}

/** Appends 16-bit stereo to one part's file; the crossfade between windows happens before. */
type Sink = { w: FileSystemWritableFileStream; written: number };

async function run(r: Running) {
  const { id } = r.state;
  const ns = r.ns, signal = r.abort.signal;
  const check = () => { if (signal.aborted) throw new Cancelled(); };
  let stageAt = performance.now();
  // U10-3: no time left until the split has timed itself: from the parts stage on (the analysis can
  // include a first-time model download, ~48 s cold against ~2-7 s warm).
  let timing: { at: number; from: number } | null = null;
  const stage = (s: Stage, within = 0) => {
    if (s !== r.state.stage) { r.state.ms[r.state.stage] = Math.round(performance.now() - stageAt); stageAt = performance.now(); }
    r.state.stage = s;
    r.state.progress = jobProgress(s, within);
    if (!timing && s === "parts") timing = { at: performance.now(), from: r.state.progress };
    r.state.left = timing ? etaText(r.state.progress, performance.now() - timing.at, timing.from) : null;
    emit();
  };
  const dir = await songDir(id, true);
  const src = await sourceFile(id);
  if (!dir || !src) throw new Error("The kept copy of the file is gone. Remove the song and add the file again.");

  // Decode (the PCM lives in this function only).
  stage("decode");
  const { ch } = await decodeAudioFile(await src.arrayBuffer());
  check();
  const n = ch[0].length, durationSec = n / RATE;
  patchSong(ns, id, { durationSec });
  // U10-2: a clip shorter than this can't be mapped or split (htdemucs works on 7.8 s windows, a map needs bars).
  if (durationSec < MIN_SECONDS) throw new TooShort();
  // Room on this computer: the parts (7 stored + the drums part while it's split) beside what's kept.
  const need = partBytes(n) * 8;
  const est = await navigator.storage.estimate?.().catch(() => null);
  if (est?.quota && est.usage !== undefined && est.quota - est.usage < need) {
    throw new Error(`Not enough room on this computer: the parts need about ${formatSize(need)}, ${formatSize(est.quota - est.usage)} is free.`);
  }

  // Tempo, key and the map, from the file itself.
  stage("analyse");
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = (ch[0][i] + ch[1][i]) / 2;
  const plan = snippetPlan(durationSec * 1000);
  const ears = new EarsClient();
  const framesP = frameSeries(mono.slice());
  let analysis: EarsAnalysis;
  try {
    const results: (EarsResult | null)[] = [];
    for (const p of plan) {
      check();
      const a = Math.floor((p.startMs / 1000) * RATE), b = Math.min(n, a + Math.floor((p.lengthMs / 1000) * RATE));
      results.push(await resampleTo16k(mono.slice(a, b), RATE).then((x) => ears.analyse(x)).catch(() => null));
      stage("analyse", results.length / (plan.length + 1));
    }
    const ok = results.filter((x): x is EarsResult => !!x);
    if (!ok.length) throw new Error("Nothing could be heard in this file.");
    const combined = await ears.combine(ok.map((x) => x.stats));
    analysis = toAnalysis({ url: id, title: songById(id)?.name ?? "", uploader: "", preview: false, durationMs: Math.round(durationSec * 1000) }, combined, plan,
      plan.map((p, i) => ({ plan: p, heardSeconds: results[i] ? p.lengthMs / 1000 : 0, result: results[i] })), new Date());
  } finally {
    ears.terminate();
  }
  mono.fill(0);
  const series = await framesP;
  check();
  const { map: built } = buildMap(series, { id, title: analysis.title, uploader: "", durationSec, earsBpm: analysis.bpm, key: analysis.key, scale: analysis.scale, heardSec: durationSec });
  const map: TrackMap = { ...built, coverage: 1 };
  patchSong(ns, id, { row: { bpm: analysis.bpm, key: analysis.key, scale: analysis.scale, styles: analysis.genres.slice(0, 2), energy: analysis.energy, brightness: analysis.brightness } });

  // The four parts, window by window, written as they come.
  stage("parts");
  const levels = new BarLevels(map.bars, map.bpm, map.originSec);
  const chords = new ChordCells(map.bars, map.bpm, map.originSec);
  const sep = new Separator();
  const names = ["drums", "bass", "other", "vocals"];
  const sinks: Sink[] = [];
  try {
    await Promise.race([sep.loaded, abortP(signal)]);
    for (const p of names) sinks.push({ w: await (await dir.getFileHandle(`${p}.pcm`, { create: true })).createWritable(), written: 0 });
    const region = WINDOW - 2 * GUARD;
    const tail: Float32Array[] = Array.from({ length: 8 }, () => new Float32Array(FADE));
    for (let start = 0, k = 0; start < n; start += region - FADE, k++) {
      check();
      const L = new Float32Array(WINDOW), R = new Float32Array(WINDOW);
      for (let i = 0; i < WINDOW; i++) { const j = start - GUARD + i; if (j >= 0 && j < n) { L[i] = ch[0][j]; R[i] = ch[1][j]; } }
      const t0 = performance.now();
      const res = await Promise.race([sep.separate(L, R, GUARD, region), abortP(signal)]);
      const took = performance.now() - t0;
      const m = Math.min(region, n - start), last = start + region >= n;
      levels.add(res.parts, 0, m, start / RATE, RATE, 1);
      const mix = new Float32Array(m);
      for (let i = 0; i < m; i++) mix[i] = (res.parts[2][i] + res.parts[3][i] + res.parts[4][i] + res.parts[5][i]) / 4;
      chords.add(mix, RATE, start / RATE);
      await writeFaded(sinks, res.parts, tail, k > 0, last ? m : m - FADE);
      res.parts.forEach((a) => a.fill(0));
      stage("parts", Math.min(1, (start + m) / n));
      if (last) break;
      // No stutter (H6): while a song plays in the Lab, leave the GPU two thirds of the time.
      r.state.yielding = foregroundBusy();
      if (r.state.yielding) await sleep(Math.min(4000, took * 2));
    }
    for (const s of sinks) await s.w.close();
    sinks.length = 0;
  } finally {
    sep.stop();
    for (const s of sinks) await s.w.abort().catch(() => {});
  }
  ch[0].fill(0); ch[1].fill(0);
  patchSong(ns, id, { bytes: await measureSong(id) });

  // The drum split over the whole drums part, read back from disk chunk by chunk.
  stage("drums");
  const splitter = new DrumSplitter();
  const subSinks: Sink[] = [];
  const subLevels = new BarLevels(map.bars, map.bpm, map.originSec);
  let method: "model" | "bands" = "model", why: string | null = null;
  try {
    const loaded = await Promise.race([splitter.loaded, abortP(signal)]);
    method = loaded.method; why = loaded.why;
    const drums = await (await dir.getFileHandle("drums.pcm")).getFile();
    for (const p of ["kick", "claps", "hats", "rest"]) subSinks.push({ w: await (await dir.getFileHandle(`${p}.pcm`, { create: true })).createWritable(), written: 0 });
    const tail: Float32Array[] = Array.from({ length: 8 }, () => new Float32Array(FADE));
    for (let start = 0, k = 0; start < n; start += DRUM_CHUNK - FADE, k++) {
      check();
      const [L, R] = await readPart(drums, start - GUARD, start + DRUM_CHUNK + GUARD);
      const t0 = performance.now();
      const job = splitter.split(L, R, RATE, { onProgress: (d, t) => stage("drums", Math.min(1, (start + (DRUM_CHUNK * d) / Math.max(1, t)) / n)) });
      const res = await Promise.race([job.promise, abortP(signal).catch((e) => { splitter.cancel(job.id); throw e; })]);
      if (!res) throw new Cancelled();
      const took = performance.now() - t0;
      const m = Math.min(DRUM_CHUNK, n - start), last = start + DRUM_CHUNK >= n;
      const parts = res.parts.map((a) => a.subarray(GUARD, GUARD + DRUM_CHUNK));
      subLevels.add(parts, 0, m, start / RATE, RATE, 1);
      await writeFaded(subSinks, parts, tail, k > 0, last ? m : m - FADE);
      res.parts.forEach((a) => a.fill(0));
      stage("drums", Math.min(1, (start + m) / n));
      if (last) break;
      r.state.yielding = foregroundBusy();
      if (r.state.yielding) await sleep(Math.min(6000, took * 2));
    }
    for (const s of subSinks) await s.w.close();
    subSinks.length = 0;
  } finally {
    splitter.stop();
    for (const s of subSinks) await s.w.abort().catch(() => {});
  }
  await dir.removeEntry("drums.pcm"); // the drums part = the sum of its four drum parts

  stage("save");
  const data: OwnSongData = {
    version: 1,
    map: { ...map, partLevels: levels.levels.map((a) => [...a]), chords: [...chords.cells], drumLevels: subLevels.levels.slice(0, 3).map((a) => [...a]) },
    analysis, frames: n, rate: RATE,
    drums: { method, why, subLevels: subLevels.levels.slice(0, 4).map((a) => [...a]) },
  };
  await writeJson(dir, "song.json", data);
  r.state.ms.save = Math.round(performance.now() - stageAt);
  patchSong(ns, id, { state: "kept", error: undefined, bytes: await measureSong(id) });
  r.state.progress = 1;
  emit();
}

/**
 * Writes one window of parts (`parts[p*2 + ch]`, p = 0…sinks-1) to the sinks: its first FADE samples
 * crossfaded with the previous window's held tail, then up to `upto`; the FADE samples after `upto`
 * are held for the next window.
 */
async function writeFaded(sinks: Sink[], parts: Float32Array[], tail: Float32Array[], blend: boolean, upto: number) {
  for (let p = 0; p < sinks.length; p++) {
    const L = parts[p * 2], R = parts[p * 2 + 1];
    const l = L.slice(0, upto), rr = R.slice(0, upto);
    if (blend) for (let i = 0; i < FADE && i < upto; i++) { const g = i / FADE; l[i] = tail[p * 2][i] * (1 - g) + l[i] * g; rr[i] = tail[p * 2 + 1][i] * (1 - g) + rr[i] * g; }
    tail[p * 2].set(L.subarray(upto, upto + FADE));
    tail[p * 2 + 1].set(R.subarray(upto, upto + FADE));
    await sinks[p].w.write(toPcm16(l, rr));
    sinks[p].written += upto;
  }
}

function abortP(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    if (signal.aborted) reject(new Cancelled());
    signal.addEventListener("abort", () => reject(new Cancelled()), { once: true });
  });
}

function frameSeries(pcm: Float32Array<ArrayBuffer>): Promise<FramesRes> {
  const w = new Worker(new URL("./frames.worker.ts", import.meta.url), { type: "module" });
  return new Promise<FramesRes>((resolve, reject) => {
    w.onmessage = (e: MessageEvent<FramesRes>) => { resolve(e.data); w.terminate(); };
    w.onerror = (e) => { reject(new Error(e.message)); w.terminate(); };
    w.postMessage({ pcm, rate: RATE } satisfies FramesReq, [pcm.buffer]);
  });
}
