/// <reference lib="webworker" />
// Drums apart (Phase 8 slice 1, H1, H8, H9): the looped drums part in, Kick / Claps & snares /
// Hats & shakers / rest out. MDX23C DrumSep fp16 on WebGPU (L304, the gate's chain: STFT in JS,
// overlap 4); without WebGPU, rough pitch bands (L305). The model is fetched once and kept in Cache
// Storage ("sixam-models", like htdemucs); it is never downloaded when WebGPU is missing.
// Rights (C2): the drums part comes in for one call, is zeroed here after, and goes back only as
// its split parts (transferred); nothing is stored, recorded or sent. The only request is the model.
import * as ort from "onnxruntime-web/webgpu";
import { DIM_F, DIM_T, DRUM_PARTS, chunkPlan, istftChunkAdd, stftChunk } from "./drumsep-dsp";
import { DRUM_SUBS, LOW_CHECK, MODEL_GROUPS, bandSplit, envelope, lowShare, relDb, restOf, unsureParts, type SplitMethod, type Unsure, type DrumSub } from "./drum-split";

/** audio-separator's default and the gate's setting: 4 chunks over every sample. */
const OVERLAP = 4;

export type SplitReq =
  | { type: "load"; url: string; noGpu: boolean }
  | { type: "split"; id: number; left: Float32Array; right: Float32Array; rate: number; rough: boolean }
  | { type: "cancel"; id: number };
export type SplitRes =
  | { type: "download"; loaded: number; total: number }
  | { type: "loaded"; method: SplitMethod; why: string | null; cached: boolean; bytes: number; ms: number }
  | { type: "progress"; id: number; done: number; total: number }
  | {
    type: "parts"; id: number; method: SplitMethod;
    /** kick L, kick R, claps L, claps R, hats L, hats R, rest L, rest R. */
    parts: Float32Array<ArrayBuffer>[];
    unsure: Record<DrumSub, Unsure | null>;
    /** The rest's level against the drums part (dB): what the model left out of its six parts. */
    restDb: number;
    /** Each part's level against the drums part (dB). */
    levelsDb: Record<DrumSub, number>;
    /** H5's spectral check: per part, the share of its energy below LOW_CHECK's frequency (0–1). */
    lowShares: Partial<Record<DrumSub, number>>;
    ms: number;
  }
  | { type: "error"; id?: number; message: string };

const post = (m: SplitRes, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);
ort.env.wasm.numThreads = 1; // threads need COOP/COEP, which would break the SoundCloud iframe
let session: ort.InferenceSession | null = null;
let method: SplitMethod | null = null;
const cancelled = new Set<number>();
let queue: Promise<void> = Promise.resolve();

async function hasGpu(): Promise<string | null> {
  const gpu = (self.navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return "no WebGPU in this browser";
  try { return (await gpu.requestAdapter()) ? null : "no WebGPU adapter"; } catch (e) { return `WebGPU adapter failed: ${String((e as Error)?.message ?? e)}`; }
}

async function modelBytes(url: string) {
  const cache = await caches.open("sixam-models").catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return { bytes: new Uint8Array(await hit.arrayBuffer()), cached: true };
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Drum model download failed (${res.status})`);
  const total = Number(res.headers.get("content-length") ?? 0);
  post({ type: "download", loaded: 0, total });
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0, lastPost = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (loaded - lastPost > 2_000_000) { post({ type: "download", loaded, total }); lastPost = loaded; }
  }
  const bytes = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) { bytes.set(c, o); o += c.length; }
  await cache?.put(url, new Response(bytes.slice(), { headers: { "content-type": "application/octet-stream" } })).catch(() => {});
  return { bytes, cached: false };
}

async function load(m: Extract<SplitReq, { type: "load" }>) {
  const t0 = performance.now();
  const why = m.noGpu ? "WebGPU switched off for this run" : await hasGpu();
  if (why) { method = "bands"; post({ type: "loaded", method, why, cached: false, bytes: 0, ms: Math.round(performance.now() - t0) }); return; }
  const { bytes, cached } = await modelBytes(m.url);
  try {
    // WebGPU only: the WASM fallback takes ~8 min per loop (gate, 10 Dec), so bands stand in.
    session = await ort.InferenceSession.create(bytes, { executionProviders: ["webgpu"], graphOptimizationLevel: "basic" });
    method = "model";
    post({ type: "loaded", method, why: null, cached, bytes: bytes.length, ms: Math.round(performance.now() - t0) });
  } catch (e) {
    method = "bands";
    post({ type: "loaded", method, why: `WebGPU couldn't run the model: ${String((e as Error)?.message ?? e).slice(0, 200)}`, cached, bytes: bytes.length, ms: Math.round(performance.now() - t0) });
  }
}

/** The model's six parts grouped into kick / claps / hats, accumulated chunk by chunk. */
async function modelSplit(id: number, left: Float32Array, right: Float32Array): Promise<Float32Array<ArrayBuffer>[][] | null> {
  const s = session!;
  const n = left.length;
  const plan = chunkPlan(n, OVERLAP);
  const L = new Float32Array(plan.padded), R = new Float32Array(plan.padded);
  L.set(left, plan.front); R.set(right, plan.front);
  // One padded stereo pair per group; the model's parts in a group add into the same arrays.
  const groups = DRUM_SUBS.map(() => [new Float32Array(plan.padded), new Float32Array(plan.padded)]);
  // A model part in no group (toms) goes to scratch arrays and so ends up in the rest (drums − three).
  let scratch: Float32Array[] | null = null;
  const dst: Float32Array[] = [];
  for (let p = 0; p < DRUM_PARTS.length; p++) {
    const g = DRUM_SUBS.findIndex((x) => MODEL_GROUPS[x].includes(p));
    const pair = g >= 0 ? groups[g] : (scratch ??= [new Float32Array(plan.padded), new Float32Array(plan.padded)]);
    dst.push(pair[0], pair[1]);
  }
  const spec = new Float32Array(4 * DIM_F * DIM_T);
  try {
    for (let k = 0; k < plan.starts.length; k++) {
      if (cancelled.has(id)) return null;
      const at = plan.starts[k];
      stftChunk(L, R, at, spec);
      const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", spec, [1, 4, DIM_F, DIM_T]) });
      const y = out[s.outputNames[0]];
      const data = (await y.getData()) as Float32Array;
      istftChunkAdd(data, dst, at, 1 / OVERLAP);
      y.dispose?.();
      post({ type: "progress", id, done: k + 1, total: plan.starts.length });
    }
    return groups.map((g) => g.map((a) => a.slice(plan.front, plan.front + n)));
  } finally {
    L.fill(0); R.fill(0);
    groups.forEach((g) => g.forEach((a) => a.fill(0)));
    scratch?.forEach((a) => a.fill(0));
  }
}

async function split(m: Extract<SplitReq, { type: "split" }>) {
  const t0 = performance.now();
  const { id, left, right, rate } = m;
  const how: SplitMethod = m.rough || method !== "model" || !session ? "bands" : "model";
  let groups: Float32Array<ArrayBuffer>[][] | null;
  if (how === "model") groups = await modelSplit(id, left, right);
  else { post({ type: "progress", id, done: 0, total: 1 }); groups = bandSplit(left, right, rate); post({ type: "progress", id, done: 1, total: 1 }); }
  if (!groups || cancelled.has(id)) { cancelled.delete(id); left.fill(0); right.fill(0); groups?.forEach((g) => g.forEach((a) => a.fill(0))); return; }
  const drums = [left, right];
  const rest = restOf(drums, groups);
  const drumsEnv = envelope(left, right);
  const env = Object.fromEntries(DRUM_SUBS.map((p, i) => [p, envelope(groups![i][0], groups![i][1])])) as Record<DrumSub, Float32Array>;
  const levelsDb = Object.fromEntries(DRUM_SUBS.map((p, i) => [p, Math.round(relDb(groups![i], drums) * 10) / 10])) as Record<DrumSub, number>;
  // H5: bands are labelled "rough" as a whole; the unsure rule is for the model's parts.
  const shares = Object.fromEntries(DRUM_SUBS.flatMap((p, i) => { const c = LOW_CHECK[p]; return c ? [[p, lowShare(groups![i][0], groups![i][1], rate, c.hz)]] : []; })) as Partial<Record<DrumSub, number>>;
  const unsure = how === "model" ? unsureParts(env, drumsEnv, shares) : { kick: null, claps: null, hats: null };
  const restDb = Math.round(relDb(rest, drums) * 10) / 10;
  left.fill(0); right.fill(0); // C2: the copy of the drums part is gone once it's split
  const parts = [...groups.flat(), ...rest];
  const lowShares = Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
  post({ type: "parts", id, method: how, parts, unsure, restDb, levelsDb, lowShares, ms: Math.round(performance.now() - t0) }, parts.map((p) => p.buffer));
}

self.onmessage = (e: MessageEvent<SplitReq>) => {
  const m = e.data;
  if (m.type === "load") load(m).catch((err) => { method = "bands"; post({ type: "loaded", method, why: `The drum model couldn't load: ${String(err?.message ?? err)}`, cached: false, bytes: 0, ms: 0 }); });
  else if (m.type === "cancel") cancelled.add(m.id);
  // One split at a time (a new loop cancels the old one, which stops at its next chunk).
  else if (m.type === "split") queue = queue.then(() => split(m)).catch((err) => post({ type: "error", id: m.id, message: String(err?.message ?? err) }));
};
