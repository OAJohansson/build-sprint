/// <reference lib="webworker" />
// MDX23C DrumSep in the browser (Phase 8 WebGPU gate, L304), spike only: a ~30 s stereo drums
// part in, kick / snare / toms / hh / ride / crash out. STFT, chunking and iSTFT run here in JS
// (drumsep-dsp.ts); only the network runs in onnxruntime-web. Model bytes are cached in Cache
// Storage like htdemucs; the audio lives for one call and is dropped.
import * as ort from "onnxruntime-web/webgpu";
import { DIM_F, DIM_T, DRUM_PARTS, chunkPlan, istftChunkAdd, stftChunk } from "./drumsep-dsp";

export type DrumReq =
  | { type: "load"; url: string; ep: "webgpu" | "wasm"; opt: "basic" | "all"; useCache: boolean }
  | { type: "split"; id: number; left: Float32Array; right: Float32Array; overlap: number };
export type DrumRes =
  | { type: "loaded"; backend: string; fetchMs: number; createMs: number; bytes: number; cached: boolean; fallback?: string; device?: Record<string, number | string> }
  | { type: "progress"; done: number; total: number }
  | { type: "parts"; id: number; parts: Float32Array<ArrayBuffer>[]; ms: { stft: number; run: number; istft: number; total: number; firstRun: number; runs: number[] }; chunks: number; memMB?: number }
  | { type: "error"; id?: number; message: string };

const post = (m: DrumRes, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);
ort.env.wasm.numThreads = 1; // threads need COOP/COEP, which would break the SoundCloud iframe
let session: ort.InferenceSession | null = null;

async function modelBytes(url: string, useCache: boolean) {
  const cache = useCache ? await caches.open("sixam-models").catch(() => null) : null;
  const hit = await cache?.match(url);
  if (hit) return { bytes: new Uint8Array(await hit.arrayBuffer()), cached: true };
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Model download failed (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  await cache?.put(url, new Response(bytes.slice(), { headers: { "content-type": "application/octet-stream" } })).catch(() => {});
  return { bytes, cached: false };
}

const heapMB = () => {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round(m.usedJSHeapSize / 1e6) : undefined;
};

async function load(m: Extract<DrumReq, { type: "load" }>) {
  await session?.release();
  session = null;
  const t0 = performance.now();
  const { bytes, cached } = await modelBytes(m.url, m.useCache);
  const t1 = performance.now();
  let backend: string = m.ep;
  let fallback: string | undefined;
  try {
    session = await ort.InferenceSession.create(bytes, { executionProviders: [m.ep], graphOptimizationLevel: m.opt });
  } catch (err) {
    if (m.ep !== "webgpu") throw err;
    fallback = String((err as Error)?.message ?? err).slice(0, 300);
    backend = "wasm";
    session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: m.opt });
  }
  const t2 = performance.now();
  let device: Record<string, number | string> | undefined;
  if (backend === "webgpu") {
    try {
      type Dev = { limits: Record<string, number>; features: Set<string> };
      const d = await (ort.env.webgpu as unknown as { device: Dev | Promise<Dev> }).device;
      device = { maxBufferSize: d.limits.maxBufferSize, maxStorageBufferBindingSize: d.limits.maxStorageBufferBindingSize, features: [...d.features].join(",") };
    } catch { /* not exposed in this ORT build */ }
  }
  post({ type: "loaded", backend, fetchMs: Math.round(t1 - t0), createMs: Math.round(t2 - t1), bytes: bytes.length, cached, fallback, device });
}

async function split(id: number, left: Float32Array, right: Float32Array, overlap: number) {
  if (!session) throw new Error("Model not loaded");
  const n = left.length;
  const plan = chunkPlan(n, overlap);
  // shortcut: the whole padded input and 12 padded outputs live in memory (~90 MB for 30 s);
  // stream chunk by chunk if this goes into the app for whole tracks.
  const L = new Float32Array(plan.padded), R = new Float32Array(plan.padded);
  L.set(left, plan.front); R.set(right, plan.front);
  const acc = Array.from({ length: DRUM_PARTS.length * 2 }, () => new Float32Array(plan.padded));
  const spec = new Float32Array(4 * DIM_F * DIM_T);
  const ms = { stft: 0, run: 0, istft: 0, total: 0, firstRun: 0, runs: [] as number[] };
  const t0 = performance.now();
  for (let k = 0; k < plan.starts.length; k++) {
    const s = plan.starts[k];
    const a = performance.now();
    stftChunk(L, R, s, spec);
    const b = performance.now();
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", spec, [1, 4, DIM_F, DIM_T]) });
    const y = out[session.outputNames[0]];
    const data = (await y.getData()) as Float32Array;
    const c = performance.now();
    istftChunkAdd(data, acc, s, 1 / overlap);
    y.dispose?.();
    const d = performance.now();
    ms.stft += b - a; ms.run += c - b; ms.istft += d - c; ms.runs.push(Math.round(c - b));
    if (k === 0) ms.firstRun = c - b;
    post({ type: "progress", done: k + 1, total: plan.starts.length });
  }
  ms.total = performance.now() - t0;
  const parts = acc.map((a) => a.slice(plan.front, plan.front + n));
  post({ type: "parts", id, parts, ms, chunks: plan.starts.length, memMB: heapMB() }, parts.map((p) => p.buffer));
}

self.onmessage = (e: MessageEvent<DrumReq>) => {
  const m = e.data;
  if (m.type === "load") load(m).catch((err) => post({ type: "error", message: String(err?.message ?? err) }));
  else if (m.type === "split") split(m.id, m.left, m.right, m.overlap).catch((err) => post({ type: "error", id: m.id, message: String(err?.message ?? err) }));
};
