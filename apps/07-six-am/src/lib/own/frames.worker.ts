/// <reference lib="webworker" />
// Songs you own: the map's frame features for a whole file, off the main thread (no stutter in what
// plays). Mono PCM in (transferred), numbers out; the samples are dropped here.
import { CHANNELS, FrameAnalyser } from "@/lib/map/frames";

export type FramesReq = { pcm: Float32Array<ArrayBuffer>; rate: number };
export type FramesRes = { fps: number; t0: number; n: number; data: Float32Array<ArrayBuffer> };

self.onmessage = (e: MessageEvent<FramesReq>) => {
  const { pcm, rate } = e.data;
  const a = new FrameAnalyser(rate);
  const parts: Float32Array[] = [];
  const step = rate * 4;
  for (let i = 0; i < pcm.length; i += step) parts.push(a.push(pcm.subarray(i, Math.min(pcm.length, i + step))));
  pcm.fill(0);
  // Frame i is centred on sample i·hop + size/2 = (i + 1)·hop, so on the series' index i + 1 (as
  // map/listen.ts toTrackTime places it); index 0 is silence.
  const count = parts.reduce((t, p) => t + p.length, 0) / CHANNELS;
  const data = new Float32Array((count + 1) * CHANNELS);
  for (let k = 0; k < CHANNELS; k++) data[k] = k <= 5 ? -120 : 0;
  let at = CHANNELS;
  for (const p of parts) { data.set(p, at); at += p.length; }
  (self as unknown as DedicatedWorkerGlobalScope).postMessage({ fps: a.fps, t0: 0, n: count + 1, data } satisfies FramesRes, [data.buffer]);
};
