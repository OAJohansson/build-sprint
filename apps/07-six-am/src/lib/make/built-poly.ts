// Built chord and lead sounds (built-sounds-design.md). Chords overlap, so no note can be measured alone:
// the loop's spectrum is explained by the notes Make plays, each with the same sound, and that sound is
// solved for (non-negative, multiplicative updates, as in non-negative matrix factorisation): how loud a
// partial is at each frequency and age, how strong each partial number is, the hiss with each hit, how long
// it rings on, and how hard each note is played (the note reader's own loudness is too even). Rendered into one-shots, one per pitch. Numbers only (C2).
import { midiToHz } from "@/lib/synths/theory";
import { fft } from "./dsp";

const RATE = 44100, W = 2048, HOP = 1024;
/** Frequency bands of a partial's level, and the ages (ms) it's given at. */
export const POLY_BANDS = 26, POLY_LO = 60, POLY_HI = 14000;
export const POLY_MS = [0, 12, 28, 50, 80, 130, 210, 340, 550, 900, 1500];
export const POLY_H = 24;
const T = POLY_MS.length;
/** Points of the beat the ducking is given at. */
export const POLY_PUMP = 16;

export type PolyRecipe = {
  v: 1;
  /** Partial level [band][POLY_MS], linear, 0–1. */
  tone: number[][];
  /** Strength of partial 1…24 beside its band's level. */
  partial: number[];
  /** Hiss level [band][POLY_MS], linear. */
  noise: number[][];
  /** Time to fall 60 dB after a note ends, s. */
  ring: number;
  /** Side over middle, 0–1. */
  width: number;
  /** Cents the song is tuned from A440. */
  cents: number;
  /** The dip under each beat (the song ducking its chords under the kick): level at 16 points of a beat, 0–1. */
  pump?: number[];
  /** How loud beside the other row of the same song, dB (the louder one 0). */
  level: number;
};
export type PolyPlayed = { t: number; dur: number; midi: number; vel: number; /** Which sound plays it (chords 0, lead 1). */ row?: number };

const bandAt = (f: number) => (Math.log(Math.max(POLY_LO, f) / POLY_LO) / Math.log(POLY_HI / POLY_LO)) * POLY_BANDS - 0.5;
/** A frequency's two bands and weights. */
const split = (f: number): [number, number, number] => { const x = Math.min(POLY_BANDS - 1, Math.max(0, bandAt(f))), b = Math.min(POLY_BANDS - 2, Math.floor(x)); return [b, 1 - (x - b), x - b]; };
/** An age's two knots and weights (ms). */
const knot = (ms: number): [number, number] => { let i = 0; while (i < T - 2 && ms >= POLY_MS[i + 1]) i++; return [i, Math.min(1, Math.max(0, (ms - POLY_MS[i]) / (POLY_MS[i + 1] - POLY_MS[i])))]; };
const RINGS = [0.08, 0.2, 0.45, 0.9, 1.8, 3.5];

function frames(x: Float32Array): { v: Float32Array[]; n: number } {
  const n = Math.max(0, Math.floor((x.length - W) / HOP) + 1), v: Float32Array[] = [];
  const win = Float64Array.from({ length: W }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W));
  for (let f = 0; f < n; f += 2) {
    const re = new Float64Array(W), im = new Float64Array(W);
    for (let i = 0; i < W; i++) { re[i] = win[i] * x[f * HOP + i]; im[i] = win[i] * (x[(f + 1) * HOP + i] ?? 0); }
    fft(re, im);
    const a = new Float32Array(W / 2), b = new Float32Array(W / 2);
    for (let k = 1; k < W / 2; k++) { const m = W - k; a[k] = Math.hypot(re[k] + re[m], im[k] - im[m]) / (W / 2); b[k] = Math.hypot(im[k] + im[m], re[m] - re[k]) / (W / 2); }
    v.push(a, b);
  }
  return { v: v.slice(0, n), n };
}

/** How much of a frame's window falls on each knot for a note of this age and length (with its ring after the end). */
function ages(startS: number, durS: number, ring: number, frame: number, out: Float64Array): boolean {
  out.fill(0);
  let any = false;
  for (let q = 0; q < 16; q++) {
    const pos = (q + 0.5) / 16, w = (0.5 - 0.5 * Math.cos(2 * Math.PI * pos)) / 8, t = (frame * HOP + pos * W) / RATE - startS;
    if (t < 0) continue;
    const g = t > durS ? w * Math.pow(10, (-3 * (t - durS)) / ring) : w;
    if (g < 1e-4) continue;
    const [i, u] = knot(Math.min(t, 1.5) * 1000);
    out[i] += g * (1 - u); out[i + 1] += g * u; any = true;
  }
  return any;
}

/** The sound that best explains `x` (mono, 44.1 kHz) when these notes are played with it, and each note's loudness (0–1, in the order given). */
export function buildPoly(x: Float32Array, side: number, notes: PolyPlayed[], cents = 0, bpm = 0, rounds = 24): { recipes: (PolyRecipe | null)[]; vels: number[] } | null {
  const idx = notes.map((_, i) => i).filter((i) => notes[i].t >= 0 && notes[i].dur > 0.02 && notes[i].t * RATE + W < x.length), use = idx.map((i) => notes[i]);
  if (use.length < 3) return null;
  const R = 1 + Math.max(...use.map((n) => n.row ?? 0)), S = POLY_BANDS * T, rowOf = use.map((n) => n.row ?? 0);
  const from = 0, { v: V, n: F } = frames(x);
  if (!F) return null;
  const top = Math.floor((POLY_HI * W) / RATE), bins = Math.min(W / 2 - 3, top);
  const binBand = Array.from({ length: bins }, (_, k) => split((k * RATE) / W));
  const lobe = (d: number) => { const a = Math.abs(d); return a >= 2 ? 0 : a < 1e-6 ? 1 : Math.abs(Math.sin(Math.PI * a) / (Math.PI * a * (1 - a * a) || 1e-9)) || (Math.abs(a - 1) < 1e-6 ? 0.5 : 0); };
  // Notes struck together share one hiss.
  const hits = [...new Set(use.map((n) => Math.round(n.t * 25) * R + (n.row ?? 0)))].map((q) => { const ns = use.map((_, i) => i).filter((i) => Math.round(use[i].t * 25) * R + rowOf[i] === q); return { t: Math.min(...ns.map((i) => use[i].t)), dur: Math.max(...ns.map((i) => use[i].dur)), ns, row: q % R }; });

  // Which point of the beat each frame is at.
  const beatS = bpm > 0 ? 60 / bpm : 0, phase = V.map((_, f) => (beatS ? Math.floor((((f * HOP + W / 2) / RATE / beatS) % 1) * POLY_PUMP) : 0));
  const sumV = new Float64Array(POLY_PUMP);
  for (let f = 0; f < F; f++) for (let k = 2; k < bins; k++) sumV[phase[f]] += V[f][k];
  const solve = (ring: number, its: number, s0?: { pump: Float64Array; tone: Float64Array; partial: Float64Array; noise: Float64Array; gain: Float64Array }) => {
    const tone = s0 ? s0.tone.slice() : new Float64Array(R * S).fill(0.01), partial = s0 ? s0.partial.slice() : new Float64Array(R * POLY_H).fill(1), noise = s0 ? s0.noise.slice() : new Float64Array(R * S).fill(1e-4), gain = s0 ? s0.gain.slice() : Float64Array.from(use, (n) => Math.max(0.05, n.vel));
    const pump = s0 ? s0.pump.slice() : new Float64Array(POLY_PUMP).fill(1);
    const hitGain = (h: number) => Math.sqrt(hits[h].ns.reduce((a, i) => a + gain[i] ** 2, 0));
    type Term = { n: number; f: number; w: Float64Array; partials: { h: number; b: number; g0: number; g1: number; k: number; l: Float64Array }[] };
    const terms: Term[] = [], hiss: { h: number; f: number; w: Float64Array }[] = [], w = new Float64Array(T);
    const parts = new Map<number, Term["partials"]>();
    for (const [ni, n] of use.entries()) {
      if (!parts.has(n.midi)) {
        const f0 = midiToHz(n.midi + cents / 100), ps: Term["partials"] = [];
        for (let h = 1; h <= POLY_H; h++) {
          const f = f0 * h, c = (f * W) / RATE, k = Math.round(c) - 1;
          if (k + 3 >= bins) break;
          const [b, g0, g1] = split(f);
          ps.push({ h: h - 1, b, g0, g1, k, l: Float64Array.from([0, 1, 2], (d) => lobe(k + d - c)) });
        }
        parts.set(n.midi, ps);
      }
      const a = Math.max(0, Math.floor(((n.t - from) * RATE - W) / HOP)), z = Math.min(F - 1, Math.ceil(((n.t - from + n.dur + Math.min(1.5, ring)) * RATE) / HOP));
      for (let f = a; f <= z; f++) if (ages(n.t - from, n.dur, ring, f, w)) terms.push({ n: ni, f, w: w.slice(), partials: parts.get(n.midi)! });
    }
    for (const [h, n] of hits.entries()) {
      const a = Math.max(0, Math.floor(((n.t - from) * RATE - W) / HOP)), z = Math.min(F - 1, Math.ceil(((n.t - from + n.dur + Math.min(1.5, ring)) * RATE) / HOP));
      for (let f = a; f <= z; f++) if (ages(n.t - from, n.dur, ring, f, w)) hiss.push({ h, f, w: w.slice() });
    }
    const M = V.map(() => new Float64Array(bins));
    const model = () => {
      for (const m of M) m.fill(1e-7);
      const lv = new Float64Array(POLY_BANDS);
      const at = (arr: Float64Array, o: number, ww: Float64Array) => { for (let b = 0; b < POLY_BANDS; b++) { let s = 0; for (let i = 0; i < T; i++) s += arr[o + b * T + i] * ww[i]; lv[b] = s; } };
      for (const t of terms) { const r = rowOf[t.n], po = r * POLY_H; at(tone, r * S, t.w); const m = M[t.f]; for (const p of t.partials) { const a = gain[t.n] * partial[po + p.h] * (p.g0 * lv[p.b] + p.g1 * lv[p.b + 1]); m[p.k] += a * p.l[0]; m[p.k + 1] += a * p.l[1]; m[p.k + 2] += a * p.l[2]; } }
      for (const t of hiss) { at(noise, hits[t.h].row * S, t.w); const m = M[t.f], g = hitGain(t.h); for (let b = 0; b < POLY_BANDS; b++) lv[b] *= g; for (let k = 1; k < bins; k++) { const [b, g0, g1] = binBand[k]; m[k] += g0 * lv[b] + g1 * lv[b + 1]; } }
      for (let f = 0; f < F; f++) { const P = pump[phase[f]], m = M[f]; if (P !== 1) for (let k = 0; k < bins; k++) m[k] *= P; }
    };
    for (let it = 0; it < its; it++) {
      model();
      // The ducking gets its own turns: corrected together with the loudness, the two overshoot.
      if (beatS && it % 4 === 3) {
        const sumM = new Float64Array(POLY_PUMP);
        for (let f = 0; f < F; f++) for (let k = 2; k < bins; k++) sumM[phase[f]] += M[f][k];
        for (let q = 0; q < POLY_PUMP; q++) if (sumM[q] > 0) pump[q] = Math.max(0.03, pump[q] * sumV[q] / sumM[q]);
        const max = Math.max(...pump);
        for (let q = 0; q < POLY_PUMP; q++) pump[q] /= max;
        for (let i = 0; i < gain.length; i++) gain[i] *= max;
        continue;
      }
      // Kullback–Leibler updates: up where the song is louder than the model, down where it's softer.
      const tn = new Float64Array(tone.length), td = new Float64Array(tone.length), pn = new Float64Array(partial.length), pd = new Float64Array(partial.length), nn = new Float64Array(noise.length), nd = new Float64Array(noise.length), gn = new Float64Array(use.length), gd = new Float64Array(use.length);
      const un = new Float64Array(POLY_BANDS), ud = new Float64Array(POLY_BANDS), lv = new Float64Array(POLY_BANDS);
      for (const t of terms) {
        const v = V[t.f], m = M[t.f], P = pump[phase[t.f]], so = rowOf[t.n] * S, po = rowOf[t.n] * POLY_H;
        un.fill(0); ud.fill(0);
        for (let b = 0; b < POLY_BANDS; b++) { let s = 0; for (let i = 0; i < T; i++) s += tone[so + b * T + i] * t.w[i]; lv[b] = s; }
        const gg = gain[t.n];
        for (const p of t.partials) {
          let q = 0, d = 0;
          for (let j = 0; j < 3; j++) { q += (p.l[j] * v[p.k + j]) / m[p.k + j]; d += p.l[j]; }
          q *= P; d *= P;
          const e = p.g0 * lv[p.b] + p.g1 * lv[p.b + 1];
          pn[po + p.h] += gg * e * q; pd[po + p.h] += gg * e * d;
          gn[t.n] += partial[po + p.h] * e * q; gd[t.n] += partial[po + p.h] * e * d;
          const g = gg * partial[po + p.h];
          un[p.b] += g * p.g0 * q; ud[p.b] += g * p.g0 * d; un[p.b + 1] += g * p.g1 * q; ud[p.b + 1] += g * p.g1 * d;
        }
        for (let b = 0; b < POLY_BANDS; b++) if (ud[b]) for (let i = 0; i < T; i++) if (t.w[i]) { tn[so + b * T + i] += un[b] * t.w[i]; td[so + b * T + i] += ud[b] * t.w[i]; }
      }
      if (it % 2 === (beatS ? 0 : 1)) for (const t of hiss) {
        const v = V[t.f], m = M[t.f], P = pump[phase[t.f]], g = hitGain(t.h) * P, so = hits[t.h].row * S;
        un.fill(0); ud.fill(0);
        for (let k = 1; k < bins; k++) { const [b, g0, g1] = binBand[k], q = v[k] / m[k]; un[b] += g0 * q; ud[b] += g0; un[b + 1] += g1 * q; ud[b + 1] += g1; }
        for (let b = 0; b < POLY_BANDS; b++) for (let i = 0; i < T; i++) if (t.w[i]) { nn[so + b * T + i] += g * un[b] * t.w[i]; nd[so + b * T + i] += g * ud[b] * t.w[i]; }
      }
      for (let i = 0; i < tone.length; i++) { if (td[i]) tone[i] *= tn[i] / td[i]; if (nd[i]) noise[i] *= nn[i] / nd[i]; }
      if (it > 1) for (let i = 0; i < gain.length; i++) if (gd[i]) gain[i] = Math.min(4, Math.max(1e-3, gain[i] * gn[i] / gd[i]));
      if (it > 3) { for (let h = 0; h < partial.length; h++) if (pd[h]) partial[h] = Math.min(4, Math.max(0.05, partial[h] * Math.sqrt(pn[h] / pd[h]))); }
    }
    model();
    let cost = 0;
    for (let f = 0; f < F; f++) for (let k = 2; k < bins; k++) { const v = V[f][k] + 1e-7, m = M[f][k]; cost += v * Math.log(v / m) - v + m; }
    return { tone, partial, noise, gain, pump, cost };
  };
  // How long it rings, on a few rounds each; then the best one to the end.
  let pick = RINGS[0], state: ReturnType<typeof solve> | null = null;
  for (const ring of RINGS) { const s = solve(ring, 6); if (!state || s.cost < state.cost) { state = s; pick = ring; } }
  const s = solve(pick, rounds, state!);
  const r3 = (v: number) => Number(v.toPrecision(3)), vels = notes.map((n) => n.vel);
  const loud = Array.from({ length: R }, (_, r) => {
    const own = use.map((_, i) => i).filter((i) => rowOf[i] === r), peak = Math.max(...s.tone.subarray(r * S, (r + 1) * S), ...s.noise.subarray(r * S, (r + 1) * S), 1e-9);
    // The loudest notes play at 1 (the 95th percentile, so one odd note doesn't push the rest down).
    const g = own.map((i) => s.gain[i]).sort((a, b) => a - b), ref = g[Math.floor(0.95 * (g.length - 1))] || 1;
    for (const i of own) vels[idx[i]] = Math.round(1000 * Math.min(1, s.gain[i] / ref)) / 1000;
    return { peak, all: own.length < 3 ? 0 : peak * ref };
  });
  const top1 = Math.max(...loud.map((x) => x.all)) || 1;
  const recipes = loud.map((x, r): PolyRecipe | null => {
    if (!x.all) return null;
    const rows = (a: Float64Array) => Array.from({ length: POLY_BANDS }, (_, b) => Array.from({ length: T }, (_, i) => r3(a[r * S + b * T + i] / x.peak)));
    return { v: 1, tone: rows(s.tone), partial: [...s.partial.subarray(r * POLY_H, (r + 1) * POLY_H)].map(r3), noise: rows(s.noise), ring: pick, width: Math.round(Math.min(1, side) * 100) / 100, ...(Math.min(...s.pump) < 0.8 ? { pump: [...s.pump].map(r3) } : {}), cents: Math.round(cents), level: Math.max(-40, Math.round(200 * Math.log10(x.all / top1)) / 10) };
  });
  return { recipes, vels };
}

const grid = (v: unknown): number[][] | null => Array.isArray(v) && v.length === POLY_BANDS && v.every((r) => Array.isArray(r) && r.length === T && r.every((x) => typeof x === "number" && x >= 0 && x <= 1)) ? (v as number[][]) : null;
/** A saved recipe we can trust, or null: numbers in range only. */
export function parsePoly(v: unknown): PolyRecipe | null {
  const o = (v ?? {}) as Record<string, unknown>, tone = grid(o.tone), noise = grid(o.noise), ok = (x: unknown, lo: number, hi: number): x is number => typeof x === "number" && x >= lo && x <= hi;
  if (o.v !== 1 || !tone || !noise || !Array.isArray(o.partial) || o.partial.length !== POLY_H || !o.partial.every((x) => ok(x, 0, 4))) return null;
  if (!ok(o.ring, 0.01, 5) || !ok(o.width, 0, 1) || !ok(o.cents, -100, 100) || !ok(o.level, -40, 0)) return null;
  if (o.pump !== undefined && (!Array.isArray(o.pump) || o.pump.length !== POLY_PUMP || !o.pump.every((x) => ok(x, 0, 1)))) return null;
  return { v: 1, tone, partial: o.partial as number[], noise, ...(o.pump ? { pump: o.pump as number[] } : {}), ring: o.ring, width: o.width, cents: o.cents, level: o.level };
}

/** One pitch as a one-shot at 44.1 kHz, `holdS` long: its level past 1.5 s stays as it was then. */
export function renderPolyNote(r: PolyRecipe, midi: number, holdS: number): Float32Array {
  const len = Math.max(441, Math.round(holdS * RATE)), o = new Float32Array(len), f0 = midiToHz(midi + r.cents / 100), HOPS = 64;
  const lv = new Float64Array(Math.ceil(len / HOPS) + 2);
  const level = (rows: number[][], b: number, g0: number, g1: number) => { for (let j = 0; j < lv.length; j++) { const [i, u] = knot(Math.min(1500, ((j * HOPS) / RATE) * 1000)); lv[j] = g0 * (rows[b][i] * (1 - u) + rows[b][i + 1] * u) + g1 * (rows[b + 1][i] * (1 - u) + rows[b + 1][i + 1] * u); } };
  for (let h = 1; h <= POLY_H && f0 * h < POLY_HI; h++) {
    const [b, g0, g1] = split(f0 * h), g = r.partial[h - 1];
    level(r.tone, b, g0, g1);
    if (Math.max(...lv) * g < 1e-5) continue;
    const w = (2 * Math.PI * f0 * h) / RATE, cr = Math.cos(w), ci = Math.sin(w);
    // Each partial starts at its own fixed place, so many notes at once don't add to one sharp peak.
    const a0 = 2 * Math.PI * ((h * h * 0.137 + midi * 0.31) % 1);
    let c = Math.cos(a0), s = Math.sin(a0);
    for (let i = 0; i < len; i++) { const j = i >> 6, u = (i & 63) / 64; o[i] += g * (lv[j] + (lv[j + 1] - lv[j]) * u) * s; const t = c * cr - s * ci; s = c * ci + s * cr; c = t; }
  }
  // Hiss: white noise shaped by the bands, frame by frame (overlapping windows).
  if (r.noise.flat().some((v) => v > 2e-4)) {
    let seed = 7919 * midi + 1;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
    const S = 1024, H = 512, bb = Array.from({ length: S / 2 }, (_, k) => split((k * RATE) / S));
    for (let p = -H; p < len; p += H) {
      const [i, u] = knot(Math.min(1500, (Math.max(0, p + H) / RATE) * 1000)), re = new Float64Array(S), im = new Float64Array(S);
      const at = r.noise.map((row) => row[i] * (1 - u) + row[i + 1] * u);
      if (Math.max(...at) < 1e-5) continue;
      for (let k = 2; k < S / 2; k++) { const [b, g0, g1] = bb[k], a = (g0 * at[b] + g1 * at[b + 1]) * 0.75, q = 2 * Math.PI * rnd(); re[k] = a * Math.cos(q); im[k] = a * Math.sin(q); }
      fft(re, im);
      for (let j = 0; j < S; j++) { const x = p + j; if (x >= 0 && x < len) o[x] += re[j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / S)) * 1.6; }
    }
  }
  for (let i = 0; i < 88 && i < len; i++) o[i] *= i / 88;
  return o;
}
