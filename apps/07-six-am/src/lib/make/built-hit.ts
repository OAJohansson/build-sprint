// Built drum sounds (built-sounds-design.md): one drum hit of the original, measured as numbers (the
// recipe) and rendered into a fresh one-shot that plays like any kit sound. Pure TS: Make's worker
// measures, anything renders. Numbers only (C2): the recipe is a pitch curve with its level, and how loud
// each band of noise is over time; the noise itself is made here, never taken from the song.
import { fft } from "./dsp";

/** Bands of the noise part, Hz, and the times (ms) its level is read at. */
export const HIT_LO = 60, HIT_HI = 18000, HIT_BANDS = 26;
export const HIT_MS = [0, 2, 4, 7, 11, 16, 23, 32, 45, 62, 85, 115, 155, 210, 280, 370, 490, 640];
/** Times (ms) the tone's phase and level are read at. */
export const TONE_MS = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6.5, 8, 10, 12.5, 15, 18, 22, 27, 33, 40, 48, 57, 67, 78, 90, 104, 120, 138, 158, 180, 205, 235, 270, 310, 360, 420, 500, 600];
const RATE = 44100;
export const N = 32768;
/** Lead kept in front of a hit while measuring, so the filters' ringing has room (samples). */
export const PRE = 4096;

export type HitRecipe = {
  v: 1;
  /** The pitched part: turns (cycles) and level at TONE_MS; null for pure noise (a hat, a clap). */
  tone: { turns: number[]; level: number[] } | null;
  /** The noise part's level (dB re the hit's peak), [band][HIT_MS]. */
  noise: number[][];
  /** Length to render, ms. */
  ms: number;
};
export type BuiltHit = { main: HitRecipe; alt: HitRecipe | null; hits: number; /** Mean likeness of the hits to their average, 0–1. */ alike: number };

const FLOOR = -90;
const edge = (b: number) => HIT_LO * Math.pow(HIT_HI / HIT_LO, b / HIT_BANDS);
const lin = (d: number) => Math.pow(10, d / 20);
const r = (x: number, k: number) => Math.round(x * k) / k;

/** Each FFT bin's band weights: neighbours cross over on a log scale, their powers adding to 1. */
const WEIGHTS = (() => {
  const w: { b: number; g: number }[][] = [];
  for (let k = 0; k <= N / 2; k++) {
    const f = (k * RATE) / N;
    if (f < HIT_LO * 0.8 || f > 20000) { w.push([]); continue; }
    const x = Math.min(HIT_BANDS - 0.5, Math.max(0.5, (Math.log(f / HIT_LO) / Math.log(HIT_HI / HIT_LO)) * HIT_BANDS)) - 0.5;
    const b = Math.min(HIT_BANDS - 1, Math.floor(x)), u = x - b;
    w.push(b + 1 < HIT_BANDS && u > 0 ? [{ b, g: Math.cos((u * Math.PI) / 2) }, { b: b + 1, g: Math.sin((u * Math.PI) / 2) }] : [{ b, g: 1 }]);
  }
  return w;
})();

/** `x` (at most N samples) split into the bands. Two real bands per complex transform. */
export function splitBands(x: Float32Array): Float32Array[] {
  const re = new Float64Array(N), im = new Float64Array(N);
  re.set(x.subarray(0, N));
  fft(re, im);
  const out = Array.from({ length: HIT_BANDS }, () => new Float32Array(N));
  for (let b = 0; b < HIT_BANDS; b += 2) {
    const a = new Float64Array(N), c = new Float64Array(N);
    // Spectrum of band b + i · band b+1, conjugated so a forward transform inverts it.
    for (let k = 0; k <= N / 2; k++) for (const { b: q, g } of WEIGHTS[k]) {
      if (q !== b && q !== b + 1) continue;
      const m = (N - k) % N, R = re[k] * g, I = im[k] * g;
      if (q === b) { a[k] += R; c[k] -= I; if (m !== k) { a[m] += R; c[m] += I; } }
      else { a[k] -= I; c[k] -= R; if (m !== k) { a[m] += I; c[m] -= R; } }
    }
    fft(a, c);
    for (let i = 0; i < N; i++) { out[b][i] = a[i] / N; if (b + 1 < HIT_BANDS) out[b + 1][i] = -c[i] / N; }
  }
  return out;
}

/** A band's level (linear power) round each of HIT_MS, from its samples after `at`. */
export function levelsAt(x: Float32Array, at: number): number[] {
  return HIT_MS.map((ms, i) => {
    const lo = i ? (HIT_MS[i - 1] + ms) / 2 : 0, hi = i + 1 < HIT_MS.length ? (ms + HIT_MS[i + 1]) / 2 : ms * 1.1;
    const a = at + Math.round((lo * RATE) / 1000), b = Math.max(a + 24, at + Math.round((hi * RATE) / 1000));
    let e = 0;
    for (let k = a; k < b && k < x.length; k++) e += x[k] * x[k];
    return e / (b - a);
  });
}
/** Band levels over time of a hit that starts at `at`, dB. */
export const hitLevels = (x: Float32Array, at = 0): number[][] => splitBands(at >= PRE || !at ? pad(x, at) : x).map((b) => levelsAt(b, PRE).map((p) => 10 * Math.log10(p + 1e-12)));
const pad = (x: Float32Array, at: number) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { const j = at - PRE + i; if (j >= 0 && j < x.length) o[i] = x[j]; } return o; };

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Low-passed analytic signal: the tone's level and turns, sample by sample. */
function analytic(x: Float32Array, hz: number) {
  const re = new Float64Array(N), im = new Float64Array(N);
  re.set(x);
  fft(re, im);
  const a = new Float64Array(N), c = new Float64Array(N);
  for (let k = 1; k < N / 2; k++) {
    const f = (k * RATE) / N, g = 2 / Math.sqrt(1 + Math.pow(f / hz, 8));
    a[k] = re[k] * g; c[k] = -im[k] * g;
  }
  fft(a, c);
  const amp = new Float64Array(N), turns = new Float64Array(N);
  let last = 0;
  for (let i = 0; i < N; i++) {
    const R = a[i] / N, I = -c[i] / N;
    amp[i] = Math.hypot(R, I);
    const t = Math.atan2(I, R) / (2 * Math.PI);
    last = i ? last + (t - last - Math.round(t - last)) : t;
    turns[i] = last;
  }
  return { amp, turns };
}

/** Straight-line reading of a curve given at `xs` (ms) at time `t` (ms), smooth enough for a level. */
function curve(xs: number[], ys: number[], t: number, from: { i: number }): number {
  while (from.i < xs.length - 2 && t >= xs[from.i + 1]) from.i++;
  const i = from.i, u = Math.min(1, Math.max(0, (t - xs[i]) / (xs[i + 1] - xs[i])));
  return ys[i] + (ys[i + 1] - ys[i]) * u;
}
/** A curve whose slope is smooth (Catmull–Rom, uneven steps): the tone's turns, so its pitch glides. */
function smooth(xs: number[], ys: number[], t: number, from: { i: number }): number {
  while (from.i < xs.length - 2 && t >= xs[from.i + 1]) from.i++;
  const i = from.i, h = xs[i + 1] - xs[i], u = (t - xs[i]) / h;
  const slope = (k: number) => k <= 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : k >= xs.length - 1 ? (ys[k] - ys[k - 1]) / (xs[k] - xs[k - 1])
    : ((ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]) * (xs[k] - xs[k - 1]) + (ys[k] - ys[k - 1]) / (xs[k] - xs[k - 1]) * (xs[k + 1] - xs[k])) / (xs[k + 1] - xs[k - 1]);
  const m0 = slope(i) * h, m1 = slope(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * ys[i + 1] + (u3 - u2) * m1;
}

function renderTone(t: NonNullable<HitRecipe["tone"]>, len: number): Float32Array {
  const o = new Float32Array(len), p = { i: 0 }, q = { i: 0 }, end = TONE_MS[TONE_MS.length - 1];
  for (let i = 0; i < len; i++) {
    const ms = (i / RATE) * 1000;
    if (ms >= end) break;
    o[i] = Math.min(1, ms / 0.3) * curve(TONE_MS, t.level, ms, q) * Math.cos(2 * Math.PI * smooth(TONE_MS, t.turns, ms, p));
  }
  return o;
}

/** The same noise every time (a fixed seed), so a recipe always renders the same sound. */
let noiseBands: Float32Array[] | null = null;
function noise(): Float32Array[] {
  if (noiseBands) return noiseBands;
  let s = 20261222;
  const x = new Float32Array(N);
  for (let i = 0; i < N; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const a = s / 2 ** 32; s = (Math.imul(s, 1664525) + 1013904223) >>> 0; x[i] = Math.sqrt(-2 * Math.log(a + 1e-9)) * Math.cos((2 * Math.PI * s) / 2 ** 32); }
  noiseBands = splitBands(x).map((b) => { let e = 0; for (const v of b) e += v * v; const g = 1 / Math.sqrt(e / N); return b.map((v) => v * g); });
  return noiseBands;
}
export function renderNoise(db: number[][], len: number): Float32Array {
  const o = new Float32Array(len), nb = noise();
  db.forEach((row, b) => {
    if (row.every((v) => v <= FLOOR)) return;
    const p = { i: 0 };
    const lv = row.map((v) => (v <= FLOOR ? 0 : lin(v)));
    for (let i = 0; i < len; i++) o[i] += nb[b][i % N] * curve(HIT_MS, lv, (i / RATE) * 1000, p); // the noise is made in one circle, so it can go round
  });
  return o;
}

/** The recipe as a one-shot at 44.1 kHz, its peak at 0.9. */
export function renderHit(h: HitRecipe): Float32Array {
  const len = Math.min(N - PRE, Math.max(441, Math.round((h.ms / 1000) * RATE)));
  const x = renderNoise(h.noise, len);
  if (h.tone) { const t = renderTone(h.tone, len); for (let i = 0; i < len; i++) x[i] += t[i]; }
  const f = Math.min(len, 220);
  for (let i = 0; i < f; i++) x[len - 1 - i] *= i / f;
  let peak = 1e-9;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  return x.map((v) => (v / peak) * 0.9);
}

/** Where the sound really starts, in samples from the read start (−10 to +12 ms): the first half
 *  millisecond that stands clear of what was playing before and within 26 dB of the hit's peak. */
export function trueStart(x: Float32Array, at: number[]): number {
  const w = 22, lo = -441, n = 44;
  const e = Array.from({ length: n }, (_, k) => median(at.map((s) => { let v = 0; for (let i = 0; i < w; i++) v += (x[s + lo + k * w + i] ?? 0) ** 2; return v / w; })));
  const top = Math.max(...e), before = median(e.slice(0, 8));
  const k = e.findIndex((v) => v > top / 400 && v > before * 6);
  return k < 0 ? 0 : lo + k * w;
}

/** Lines the hits up on each other (to a sample) and averages them. */
function align(x: Float32Array, starts: number[]): { at: number[]; avg: Float32Array; alike: number } {
  const L = 5200, S = 400;
  let avg = pad(x, starts[starts.length >> 1]);
  let lag = starts.map(() => 0), alike = 0;
  for (let it = 0; it < 4; it++) {
    const step = it < 2 ? 4 : 1, reach = it < 2 ? S : 8;
    alike = 0;
    lag = starts.map((s, k) => {
      let best = -Infinity, bl = lag[k];
      for (let l = lag[k] - (it < 2 ? S + lag[k] : reach); l <= (it < 2 ? S : lag[k] + reach); l += step) {
        let c = 0, e = 0;
        for (let i = 0; i < L; i += 2) { const v = x[s + l + i - 200] ?? 0; c += v * avg[PRE - 200 + i]; e += v * v; }
        const q = c / Math.sqrt(e + 1e-9);
        if (q > best) { best = q; bl = l; }
      }
      let ea = 0; for (let i = 0; i < L; i += 2) ea += avg[PRE - 200 + i] ** 2;
      alike += best / Math.sqrt(ea + 1e-9) / starts.length;
      return bl;
    });
    avg = new Float32Array(N);
    starts.forEach((s, k) => { const p = pad(x, s + lag[k]); for (let i = 0; i < N; i++) avg[i] += p[i] / starts.length; });
  }
  // The reader's times are kept on average: only the scatter is taken out.
  const mid = Math.round(median(lag)), at = starts.map((s, k) => s + lag[k] - mid);
  const out = new Float32Array(N);
  at.forEach((s) => { const p = pad(x, s); for (let i = 0; i < N; i++) out[i] += p[i] / at.length; });
  return { at: at.map((s) => s + trueStart(x, at)), avg: out, alike };
}

/** One recipe from hits already lined up. `gapMs`: room before the next hit. */
function recipeOf(x: Float32Array, at: number[], pitched: boolean, gapMs: number, toneHz: number): HitRecipe {
  const hits = at.map((s) => pad(x, s));
  const ms = Math.min(gapMs * 0.95, HIT_MS[HIT_MS.length - 1]);
  let tone: HitRecipe["tone"] = null;
  let sung = new Float32Array(N);
  if (pitched) {
    const avg = new Float32Array(N);
    for (const h of hits) for (let i = 0; i < N; i++) avg[i] += h[i] / hits.length;
    const { amp, turns } = analytic(avg, toneHz);
    const j = TONE_MS.map((t) => PRE + Math.round((t * RATE) / 1000));
    tone = { turns: j.map((i) => r(turns[i] - Math.floor(turns[PRE]), 1e4)), level: j.map((i, k) => (TONE_MS[k] > ms ? 0 : r(amp[i], 1e5))) };
    sung = new Float32Array(N);
    sung.set(renderTone(tone, N - PRE), PRE);
  }
  // Each band's level over the hits is their median, so another drum on one hit doesn't count.
  const all = hits.map((h) => splitBands(h).map((b) => levelsAt(b, PRE)));
  const want = all[0].map((row, b) => row.map((_, i) => 10 * Math.log10(median(all.map((h) => h[b][i])) + 1e-12)));
  const top = Math.max(...want.flat()), cut = top - 75;
  // The noise fills what the tone doesn't reach. Render both, measure as the hits were, correct.
  const power = (d: number) => Math.pow(10, d / 10);
  const measure = (x: Float32Array) => splitBands(x).map((b) => levelsAt(b, PRE));
  const t0 = measure(sung);
  let db = want.map((row, b) => row.map((v, i) => {
    const left = power(v) - t0[b][i];
    // Under 250 Hz a drum's body is its tone: noise there only blurs it.
    return v < cut || HIT_MS[i] > ms || left < power(v) * 0.1 || (tone && edge(b) < 250) ? FLOOR : 10 * Math.log10(left);
  }));
  for (let it = 0; it < 6; it++) {
    const o = sung.slice(), n = renderNoise(db, N - PRE);
    for (let i = 0; i < n.length; i++) o[PRE + i] += n[i];
    const got = measure(o);
    db = db.map((row, b) => row.map((v, i) => (v <= FLOOR ? FLOOR : Math.max(cut - 20, Math.min(want[b][i] + 3, v + 0.8 * Math.max(-12, Math.min(12, want[b][i] - 10 * Math.log10(got[b][i] + 1e-12))))))));
  }
  return { v: 1, tone, noise: db.map((row) => row.map((v) => r(v, 10))), ms: Math.round(ms) };
}

export type BuildOpts = { pitched: boolean; /** Top of the pitched part, Hz. */ toneHz?: number; /** Which hits are the "other" ones (every second beat). */ alt?: boolean[] };
/** Under this the hits are too unlike each other for one waveform average to mean anything. */
const ALIKE = 0.8;

/** Measures a row's hits (sample positions at 44.1 kHz in `x`, mono) into a recipe; null with nothing to measure. */
export function buildHit(x: Float32Array, starts: number[], o: BuildOpts): BuiltHit | null {
  const use = starts.filter((s) => s > 0 && s + 2000 < x.length);
  if (!use.length) return null;
  const pick = use.length > 24 ? use.filter((_, i) => i % Math.ceil(use.length / 24) < 1 || i < 0) : use;
  const list = o.alt ? use.slice(0, 48) : pick;
  const gaps = use.slice(1).map((s, i) => ((s - use[i]) / RATE) * 1000);
  const gapMs = Math.max(60, gaps.length ? median(gaps) : 600);
  const { at, alike } = align(x, list);
  const pitched = o.pitched && alike >= ALIKE;
  const make = (a: number[]) => recipeOf(x, a, pitched, gapMs, o.toneHz ?? 900);
  const main = make(at);
  const alt: HitRecipe | null = null;
  if (o.alt) {
    const flag = list.map((s) => o.alt![starts.indexOf(s)]);
    const A = at.filter((_, i) => !flag[i]), B = at.filter((_, i) => flag[i]);
    if (A.length >= 4 && B.length >= 4) {
      // Two sounds only when the two groups differ more than each group does within itself.
      const half = (v: number[], k: number) => v.filter((_, i) => i % 2 === k);
      const lv = (v: number[]) => { const all = v.slice(0, 12).map((s) => hitLevels(x, s)); return all[0].map((row, b) => row.map((_, i) => median(all.map((h) => h[b][i])))); };
      const far = (p: number[], q: number[]) => heardDistance(lv(p), lv(q), gapMs), across = far(A, B), within = Math.max(far(half(A, 0), half(A, 1)), far(half(B, 0), half(B, 1)));
      if (across > 1.5 * within && across > 0.6) return { main: make(A), alt: make(B), hits: use.length, alike };
    }
  }
  return { main, alt, hits: use.length, alike };
}

// ── How far apart two hits sound ────────────────────────────────────────────────────────────────

/** A-weighting (dB) at each band's middle: how loud the ear hears it. */
const EAR = Array.from({ length: HIT_BANDS }, (_, b) => {
  const f2 = (edge(b) * edge(b + 1));
  const a = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  // Half of it: at club level the ear is flatter than A-weighting, and the low end is felt too.
  return (20 * Math.log10(a) + 2) * 0.5;
});
/** How far (dB, as heard) two hits' levels sit apart: every moment of the hit and every band that can
 *  be heard counts, so a missing click or missing highs cost as much as a wrong tail (OR8-10). The
 *  overall loudness is taken out first. */
export function heardDistance(a: number[][], b: number[][], ms = Infinity): number {
  const T = HIT_MS.filter((t, i) => !i || t <= ms * 0.85).length;
  a = a.map((r) => r.slice(0, T)); b = b.map((r) => r.slice(0, T));
  const heard = (l: number[][]) => l.map((row, k) => row.map((v) => v + EAR[k]));
  const A = heard(a), B = heard(b), sum = (l: number[][]) => { let e = 0; l.forEach((row) => row.forEach((v) => { e += Math.pow(10, v / 20); })); return 20 * Math.log10(e); };
  const g = sum(A) - sum(B);
  const top = Math.max(...A.flat(), ...B.flat().map((v) => v + g));
  let d = 0, w = 0;
  for (let k = 0; k < HIT_BANDS; k++) for (let i = 0; i < T; i++) {
    const p = Math.max(A[k][i], top - 48), q = Math.max(B[k][i] + g, top - 48);
    // Weight: how far the louder of the two stands above what can be heard.
    const wi = (Math.max(p, q) - (top - 48)) / 48;
    d += wi * Math.min(30, Math.abs(p - q)); w += wi;
  }
  return w ? d / w : 0;
}

/** The original's hit as measured: each band and moment's median over up to 16 hits (sample positions at 44.1 kHz). */
export function originalLevels(x: Float32Array, starts: number[]): number[][] {
  const use = starts.filter((s) => s > 0 && s + 2000 < x.length), every = Math.max(1, Math.ceil(use.length / 16)), off = trueStart(x, use);
  const all = use.filter((_, i) => i % every === 0).map((s) => hitLevels(x, s + off));
  return all[0].map((row, b) => row.map((_, i) => r(median(all.map((h) => h[b][i])), 10)));
}

/** Any rate to 44.1 kHz (cubic): the measuring works at one rate. */
export function to441(x: Float32Array, rate: number): Float32Array {
  if (rate === RATE) return x.slice();
  const k = rate / RATE, o = new Float32Array(Math.floor(x.length / k));
  for (let i = 0; i < o.length; i++) {
    const p = i * k, j = Math.floor(p), u = p - j, a = x[j - 1] ?? 0, b = x[j], c = x[j + 1] ?? 0, d = x[j + 2] ?? 0;
    o[i] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  }
  return o;
}
