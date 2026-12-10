"use client";

// DrumSep WebGPU gate (L304): loads MDX23C DrumSep (fp32 or fp16) into a worker, splits the
// spike's htdemucs drums loops (or a WAV you pick), reports load and run times, compares each
// part to the ORT-CPU reference (SI-SDR) and plays each part. Results on window.__drumsep.
import { useEffect, useRef, useState } from "react";
import { DRUM_PARTS, readWav, siSdr } from "@/lib/lab/drumsep-dsp";
import type { DrumReq, DrumRes } from "@/lib/lab/drumsep.worker";

type Model = "fp32" | "fp16";
type Props = { auto: boolean; model: Model; ep: "webgpu" | "wasm"; opt: "basic" | "all"; overlap: number; loops: string[]; useCache: boolean };
type Result = Record<string, unknown>;
declare global { interface Window { __drumsep?: { results: Result[]; log: string[]; done?: boolean; error?: string } } }

const FILE = "/dev/drumsep-spike/file";
const MODEL_FILE: Record<Model, string> = { fp32: "mdx23c_drumsep_core.onnx", fp16: "mdx23c_drumsep_core_fp16.onnx" };
const LOOPS = ["tgheer1", "tgheer2", "riesling1", "riesling2", "chardonnay1"];

async function wav(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return readWav(await r.arrayBuffer());
}

type Lim = Record<string, number>;
type Adapter = { limits: Lim; features: Set<string>; info?: Record<string, string> };
async function adapterInfo() {
  const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu;
  if (!gpu) return { gpu: "navigator.gpu missing" };
  const a = await gpu.requestAdapter();
  if (!a) return { gpu: "no adapter" };
  return {
    vendor: a.info?.vendor, architecture: a.info?.architecture, description: a.info?.description,
    maxBufferSize: a.limits.maxBufferSize, maxStorageBufferBindingSize: a.limits.maxStorageBufferBindingSize,
    maxComputeWorkgroupStorageSize: a.limits.maxComputeWorkgroupStorageSize, shaderF16: a.features.has("shader-f16"),
  };
}

const mainHeapMB = () => {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round(m.usedJSHeapSize / 1e6) : undefined;
};

export function DrumsepSpike(p: Props) {
  const [log, setLog] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState<Model>(p.model);
  const [overlap, setOverlap] = useState(p.overlap);
  const [ep, setEp] = useState(p.ep);
  const [loop, setLoop] = useState(p.loops[0] ?? "tgheer1");
  const [playable, setPlayable] = useState<{ name: string; ch: Float32Array[] }[]>([]);
  const worker = useRef<Worker | null>(null);
  const loaded = useRef<string>("");
  const ctx = useRef<AudioContext | null>(null);
  const src = useRef<AudioBufferSourceNode | null>(null);
  const api = useRef<NonNullable<Window["__drumsep"]>>({ results: [], log: [] });
  const started = useRef(false);

  const say = (s: string) => { api.current.log.push(s); setLog((l) => [...l.slice(-40), s]); };
  const add = (r: Result) => { api.current.results.push(r); setResults((x) => [...x, r]); };

  const call = <T extends DrumRes["type"]>(msg: DrumReq, want: T, transfer: Transferable[] = []) =>
    new Promise<Extract<DrumRes, { type: T }>>((resolve, reject) => {
      if (!worker.current) worker.current = new Worker(new URL("../../../lib/lab/drumsep.worker.ts", import.meta.url), { type: "module" });
      const w = worker.current;
      w.onmessage = (e: MessageEvent<DrumRes>) => {
        const m = e.data;
        if (m.type === "progress") { if (m.done === 1 || m.done % 10 === 0 || m.done === m.total) say(`chunk ${m.done}/${m.total}`); }
        else if (m.type === "error") reject(new Error(m.message));
        else if (m.type === want) resolve(m as Extract<DrumRes, { type: T }>);
      };
      w.postMessage(msg, transfer);
    });

  async function ensureModel(m: Model, e: "webgpu" | "wasm") {
    const key = `${m}-${e}-${p.opt}`;
    if (loaded.current === key) return;
    say(`loading ${m} on ${e} (opt ${p.opt}, cache ${p.useCache})…`);
    const r = await call({ type: "load", url: `${FILE}/models/${MODEL_FILE[m]}`, ep: e, opt: p.opt, useCache: p.useCache }, "loaded");
    loaded.current = key;
    const out = { step: "load", model: m, requested: e, backend: r.backend, fetchMs: r.fetchMs, createMs: r.createMs, loadMs: r.fetchMs + r.createMs, MB: Math.round(r.bytes / 1e6), cached: r.cached, fallback: r.fallback, device: r.device };
    say(JSON.stringify(out));
    add(out);
  }

  async function splitOne(name: string, input: { ch: Float32Array[] }, m: Model, ov: number) {
    const n = input.ch[0].length;
    const left = input.ch[0].slice(), right = input.ch[1].slice();
    const r = await call({ type: "split", id: 1, left, right, overlap: ov }, "parts", [left.buffer, right.buffer]);
    const seconds = n / 44100;
    const out: Result = {
      step: "split", loop: name, model: m, overlap: ov, chunks: r.chunks, audioS: +seconds.toFixed(1),
      totalMs: Math.round(r.ms.total), runMs: Math.round(r.ms.run), stftMs: Math.round(r.ms.stft), istftMs: Math.round(r.ms.istft),
      firstChunkMs: Math.round(r.ms.firstRun), medianChunkMs: [...r.ms.runs].sort((a, b) => a - b)[r.ms.runs.length >> 1],
      totalPer30s: Math.round((r.ms.total * 30) / seconds), workerHeapMB: r.memMB, mainHeapMB: mainHeapMB(),
    };
    const parts = DRUM_PARTS.map((_, i) => [r.parts[i * 2], r.parts[i * 2 + 1]]);
    if (LOOPS.includes(name)) {
      for (const [label, dir] of [["vsOrtCpuFp32", "mdx23c_ort"], ["vsAudioSeparator", "mdx23c"]] as const) {
        const s: Record<string, number> = {};
        for (let i = 0; i < DRUM_PARTS.length; i++) {
          const ref = await wav(`${FILE}/out/${name}/A/${dir}/${DRUM_PARTS[i]}.wav`).catch(() => null);
          if (ref) s[DRUM_PARTS[i]] = +siSdr(ref.ch, parts[i]).toFixed(1);
        }
        out[label] = s;
      }
      // control: a wrong pairing must score low, so a high score above is not an artefact
      const snareRef = await wav(`${FILE}/out/${name}/A/mdx23c_ort/snare.wav`).catch(() => null);
      if (snareRef) out.controlKickVsSnareRef = +siSdr(snareRef.ch, parts[0]).toFixed(1);
    }
    say(JSON.stringify(out));
    add(out);
    setPlayable([{ name: `${name} input`, ch: input.ch }, ...DRUM_PARTS.map((d, i) => ({ name: d, ch: parts[i] }))]);
  }

  async function run(loops: string[], m: Model, e: "webgpu" | "wasm", ov: number) {
    setBusy(true);
    try {
      await ensureModel(m, e);
      for (const name of loops) { say(`splitting ${name}…`); await splitOne(name, await wav(`${FILE}/out/${name}/htdemucs_drums.wav`), m, ov); }
    } catch (err) {
      api.current.error = String((err as Error)?.message ?? err);
      say(`error: ${api.current.error}`);
    } finally { setBusy(false); }
  }

  async function runFile(f: File) {
    setBusy(true);
    try {
      await ensureModel(model, ep);
      const w = readWav(await f.arrayBuffer());
      if (w.sr !== 44100) throw new Error(`needs 44.1 kHz, got ${w.sr}`);
      await splitOne(f.name, w, model, overlap);
    } catch (err) { say(`error: ${String((err as Error)?.message ?? err)}`); } finally { setBusy(false); }
  }

  function play(ch: Float32Array[]) {
    src.current?.stop();
    const c = (ctx.current ??= new AudioContext({ sampleRate: 44100 }));
    const b = c.createBuffer(2, ch[0].length, 44100);
    b.copyToChannel(ch[0] as Float32Array<ArrayBuffer>, 0); b.copyToChannel(ch[1] as Float32Array<ArrayBuffer>, 1);
    const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(); src.current = s;
  }

  useEffect(() => {
    window.__drumsep = api.current;
    if (!p.auto || started.current) return;
    started.current = true;
    (async () => {
      const a = await adapterInfo();
      say(`adapter ${JSON.stringify(a)}`);
      add({ step: "adapter", ...a });
      await run(p.loops, p.model, p.ep, p.overlap);
      api.current.done = true;
      say("done");
    })();
    return () => {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => worker.current?.terminate(), []);

  return (
    <main className="mx-auto max-w-3xl p-6 font-mono text-xs">
      <h1 className="mb-3 text-base">DrumSep WebGPU gate (dev)</h1>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select value={model} onChange={(e) => setModel(e.target.value as Model)} className="border px-1">
          <option value="fp32">fp32 (438 MB)</option><option value="fp16">fp16 (219 MB)</option>
        </select>
        <select value={ep} onChange={(e) => setEp(e.target.value as "webgpu" | "wasm")} className="border px-1">
          <option value="webgpu">webgpu</option><option value="wasm">wasm</option>
        </select>
        <select value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} className="border px-1">
          {[1, 2, 4].map((o) => <option key={o} value={o}>overlap {o}</option>)}
        </select>
        <select value={loop} onChange={(e) => setLoop(e.target.value)} className="border px-1">
          {LOOPS.map((l) => <option key={l}>{l}</option>)}
        </select>
        <button disabled={busy} onClick={() => run([loop], model, ep, overlap)} className="border px-2">Split loop</button>
        <button disabled={busy} onClick={async () => { const a = await adapterInfo(); say(`adapter ${JSON.stringify(a)}`); add({ step: "adapter", ...a }); }} className="border px-2">GPU limits</button>
        <label className="border px-2">WAV… <input type="file" accept=".wav" className="hidden" onChange={(e) => e.target.files?.[0] && runFile(e.target.files[0])} /></label>
      </div>
      {playable.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {playable.map((x) => <button key={x.name} onClick={() => play(x.ch)} className="border px-2">▶ {x.name}</button>)}
          <button onClick={() => src.current?.stop()} className="border px-2">■ stop</button>
        </div>
      )}
      <pre className="whitespace-pre-wrap">{results.map((r) => JSON.stringify(r)).join("\n")}</pre>
      <pre className="mt-3 whitespace-pre-wrap opacity-60">{log.join("\n")}</pre>
    </main>
  );
}
