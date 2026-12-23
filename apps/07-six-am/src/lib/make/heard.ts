// How close a whole loop of Mine sounds to the original part, moment by moment (22 Dec): both split into
// 30 bands from 30 Hz to 16 kHz every 23 ms, weighted by what the ear hears, loudness taken out first. One
// measure for every layer, and not the one any sound is built with. Pure.
import { fft } from "./dsp";

const BANDS = 30, LO = 30, HI = 16000, W = 4096;
/** [frame][band] level, dB. */
export function heardFrames(left: Float32Array, right: Float32Array, rate: number): Float32Array[] {
  const hop = Math.round(rate * 0.023), n = Math.min(left.length, right.length), out: Float32Array[] = [];
  const win = Float64Array.from({ length: W }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W));
  const band = Int8Array.from({ length: W / 2 }, (_, k) => { const f = (k * rate) / W; return f < LO || f >= HI ? -1 : Math.floor((Math.log(f / LO) / Math.log(HI / LO)) * BANDS); });
  // Two frames per transform (one real, one imaginary).
  for (let s = 0; s + W + hop <= n; s += 2 * hop) {
    const re = new Float64Array(W), im = new Float64Array(W);
    for (let i = 0; i < W; i++) { re[i] = win[i] * (left[s + i] + right[s + i]); im[i] = win[i] * (left[s + hop + i] + right[s + hop + i]); }
    fft(re, im);
    const a = new Float32Array(BANDS), b = new Float32Array(BANDS);
    for (let k = 1; k < W / 2; k++) {
      const q = band[k]; if (q < 0) continue;
      const m = W - k, ar = (re[k] + re[m]) / 2, ai = (im[k] - im[m]) / 2, br = (im[k] + im[m]) / 2, bi = (re[m] - re[k]) / 2;
      a[q] += ar * ar + ai * ai; b[q] += br * br + bi * bi;
    }
    out.push(a.map((v) => 10 * Math.log10(v + 1e-9)), b.map((v) => 10 * Math.log10(v + 1e-9)));
  }
  return out;
}

const EAR = Array.from({ length: BANDS }, (_, b) => {
  const f2 = (LO * Math.pow(HI / LO, (b + 0.5) / BANDS)) ** 2;
  return 0.5 * (20 * Math.log10((12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2))) + 2);
});

/** A loop's distance as a score out of 100: about 95 can't be told apart, two halves of one song's bass score about 70. */
export const loopScore = (d: number) => Math.round(100 * Math.exp(-d / 19));

/** Mean difference (dB, as heard) between two loops' frames; 0 = the same. */
export function loopDistance(a: Float32Array[], b: Float32Array[]): number {
  const n = Math.min(a.length, b.length), loud = (f: Float32Array[]) => { let e = 0; for (let i = 0; i < n; i++) for (let k = 0; k < BANDS; k++) e += Math.pow(10, (f[i][k] + EAR[k]) / 10); return 10 * Math.log10(e / n + 1e-9); };
  const la = loud(a), lb = loud(b), floor = -36;
  let d = 0, w = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < BANDS; k++) {
    const p = Math.max(floor, a[i][k] + EAR[k] - la), q = Math.max(floor, b[i][k] + EAR[k] - lb), g = Math.max(p, q) - floor;
    d += g * Math.min(30, Math.abs(p - q)); w += g;
  }
  return w ? d / w : 0;
}

/** Where two loops differ, for finding out why: per band and per slice of time, `b` minus `a` (dB, as heard),
 *  the size of the difference, and the band's share of the loop's weight. Numbers only. */
export function loopMiss(a: Float32Array[], b: Float32Array[], slices: number) {
  const n = Math.min(a.length, b.length), loud = (f: Float32Array[]) => { let e = 0; for (let i = 0; i < n; i++) for (let k = 0; k < BANDS; k++) e += Math.pow(10, (f[i][k] + EAR[k]) / 10); return 10 * Math.log10(e / Math.max(1, n) + 1e-12); };
  const la = loud(a), lb = loud(b), row = (m: number) => Array.from({ length: m }, () => [0, 0, 0]), bands = row(BANDS), time = row(slices);
  for (let i = 0; i < n; i++) for (let k = 0; k < BANDS; k++) {
    const p = Math.max(-36, a[i][k] + EAR[k] - la), q = Math.max(-36, b[i][k] + EAR[k] - lb), g = Math.max(p, q) + 36;
    for (const c of [bands[k], time[Math.floor((i * slices) / n)]]) { c[0] += g * Math.min(30, Math.abs(p - q)); c[1] += g * (q - p); c[2] += g; }
  }
  const all = bands.reduce((s, c) => s + c[2], 0) || 1, r = (v: number) => Math.round(v * 10) / 10;
  const say = (c: number[]) => ({ d: r(c[0] / (c[2] || 1)), sign: r(c[1] / (c[2] || 1)), pct: Math.round((100 * c[2]) / all) });
  return { bands: bands.map((c, k) => ({ hz: Math.round(LO * Math.pow(HI / LO, (k + 0.5) / BANDS)), ...say(c) })), time: time.map(say) };
}
