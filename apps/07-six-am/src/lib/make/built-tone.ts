// The gliding note inside an effect (built-sounds-design.md): a synth riser or a tonal fall. Chords stay on
// their notes, so a line that keeps climbing (or falling) up to the join, and stands out of the spectrum all
// the way, is an effect. Kept as its start, its climb and how loud each overtone is over time. Numbers only (C2).
import { fft, hann } from "./dsp";

export const TONE_PARTS = 16, TONE_POINTS = 8;
export type FxTone = {
  /** Where it starts (Hz), how far it goes (octaves, minus is down) and its curve (1 = steady, 2 = late). */
  hz: number; oct: number; shape: number;
  /** The tone's share of the effect's energy, 0–1. */
  mix: number;
  /** Level [overtone][time], dB beside the loudest; −60 = nothing. */
  parts: number[][];
};
const W = 8192, PER = 24, LO = 220, BINS = PER * 5, N = 24;
const pathAt = (t: Pick<FxTone, "oct" | "shape">, u: number) => t.oct * Math.pow(u, t.shape);

function power(x: Float32Array, c: number, win: ArrayLike<number>): Float64Array {
  const re = new Float64Array(W), im = new Float64Array(W), a = Math.round(c - W / 2);
  for (let i = 0; i < W; i++) { const j = a + i; re[i] = j >= 0 && j < x.length ? x[j] * win[i] : 0; }
  fft(re, im);
  const p = new Float64Array(W / 2);
  for (let k = 0; k < W / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
  return p;
}
const peak = (p: Float64Array, hz: number, rate: number) => { const k = (hz * W) / rate, a = Math.max(1, Math.floor(k * 0.985 - 0.5)), b = Math.min(p.length - 1, Math.ceil(k * 1.015 + 0.5)); let m = 0; for (let i = a; i <= b; i++) m = Math.max(m, p[i]); return m; };
/** How far each quarter-tone bin stands out of its surroundings, dB. */
function standOut(p: Float64Array, rate: number): Float32Array {
  const db = Float32Array.from({ length: BINS + 16 }, (_, b) => 10 * Math.log10(peak(p, LO * Math.pow(2, (b - 8) / PER), rate) + 1e-12)), out = new Float32Array(BINS), floor = Math.max(...db) - 45; // far under the loudest there is nothing to hear
  for (let i = 0; i < db.length; i++) db[i] = Math.max(floor, db[i]);
  for (let b = 0; b < BINS; b++) { const near = Array.from(db.subarray(b, b + 17)).sort((m, n) => m - n); out[b] = Math.max(0, db[b + 8] - near[5]); }
  return out;
}

/** A gliding note that ends (a riser) or starts (a fall) at `atS`, or null. */
// shortcut: thresholds picked on planted glides and on loops without any; a slide shorter than a bar, or one that wobbles, isn't heard.
export function hearGlide(mid: Float32Array, rate: number, up: boolean, atS: number, barS: number, loopS: number): { bars: number; tone: Omit<FxTone, "mix" | "parts"> } | null {
  const win = hann(W);
  let best: { score: number; bars: number; tone: Omit<FxTone, "mix" | "parts"> } | null = null;
  for (const bars of [1, 2, 4]) {
    if ((up ? atS : loopS - atS) < bars * barS - 0.01) continue;
    const from = up ? atS - bars * barS : atS, len = bars * barS, edgeS = W / 2 / rate;
    // The quiet end (a riser's start, a fall's tail) may be under everything else, so only the loud three quarters count.
    const us = Array.from({ length: N }, (_, i) => (up ? 0.25 : 0) + (0.75 * (i + 0.5)) / N).filter((u) => from + u * len > edgeS && from + u * len < loopS - edgeS / 2);
    const map = us.map((u) => standOut(power(mid, (from + u * len) * rate, win), rate));
    for (const shape of [1, 1.6, 2.2]) for (let q = 5; q <= 36; q++) {
      const oct = ((up ? 1 : -1) * q) / 12, shift = us.map((u) => Math.round(pathAt({ oct, shape }, u) * PER));
      for (let b = 0; b < BINS; b++) {
        let sum = 0, hit = 0, n = 0, far = 0, farHit = 0;
        for (let i = 0; i < map.length; i++) { const k = b + shift[i]; if (k < 0 || k >= BINS) continue; const v = map[i][k]; n++; sum += Math.min(18, v); if (v > 7) hit++; if (up ? us[i] < 0.5 : us[i] > 0.5) { far++; if (v > 7) farHit++; } }
        // The half away from the join has to be there too, or the glide is really a shorter one.
        if (n < map.length * 0.85 || hit < n * 0.84 || farHit < far * 0.7) continue;
        const score = (sum / n) * Math.pow(bars, shape > 1.5 ? 0.15 : 0.25); // a late curve is often a held note, then a shorter glide
        if (sum / n > 10 && (!best || score > best.score)) best = { score, bars, tone: { hz: LO * Math.pow(2, b / PER), oct, shape } };
      }
    }
  }
  if (!best) return null;
  // The line found may be an overtone: the start whose overtones stand out most, and miss least, is the real one.
  const { bars } = best, from = up ? atS - bars * barS : atS, at = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95].map((u) => (up ? u : 1 - u)), ps = at.map((u) => power(mid, (from + u * bars * barS) * rate, win));
  const db = (p: Float64Array, hz: number) => { const k = (hz * W) / rate, a = Math.floor(k), q = k - a; return 10 * Math.log10(p[a] * (1 - q) + p[a + 1] * q + 1e-12); };
  const clear = (t: typeof best.tone, h: number, wide: boolean) => {
    let s = 0, n = 0;
    ps.forEach((p, i) => { const f = t.hz * h * Math.pow(2, pathAt(t, at[i])); if (f < 60 || f > 12000) return; n++; s += Math.max(-3, Math.min(18, (wide ? 10 * Math.log10(peak(p, f, rate) + 1e-12) : db(p, f)) - (db(p, f * 0.94) + db(p, f * 1.06)) / 2)); });
    return n >= 4 ? s / n : null;
  };
  const series = (t: typeof best.tone, wide = false) => { let s = 0; for (let h = 1; h <= 16; h++) { const c = clear(t, h, wide); if (c !== null) s += c > 5 ? c : -4; } return s; };
  let tone = best.tone, top = series(tone, true);
  for (let k = 2; k <= 10; k++) { const t = { ...best.tone, hz: best.tone.hz / k }, v = t.hz < 45 ? -1e9 : series(t, true); if (v > top) { top = v; tone = t; } }
  // Then its start, climb and curve are fitted finer than the search's quarter tones.
  top = series(tone);
  for (const step of [2, 1, 0.5, 0.25]) for (let turn = 0; turn < 6; turn++) {
    let moved = false;
    for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, -1, 0], [0, 1, 1], [1, 0, 1], [1, 0, -1]]) for (const g of [step, -step]) {
      const t = { hz: tone.hz * Math.pow(2, (a * g) / 48), oct: tone.oct + (b * g) / 48, shape: Math.max(0.5, Math.min(3, tone.shape + c * g * 0.1)) }, v = series(t);
      if (v > top + 1e-6) { top = v; tone = t; moved = true; }
    }
    if (!moved) break;
  }
  tone.shape = Math.round(tone.shape * 100) / 100;
  return { bars, tone };
}

/** How loud each overtone is over the glide, with its energy (mean square), or null when it's nearly nothing. */
export function buildGlide(mid: Float32Array, rate: number, t: Omit<FxTone, "mix" | "parts">, startS: number, lenS: number): { parts: number[][]; ms: number } | null {
  const win = hann(W); let wp = 0; for (let i = 0; i < W; i++) wp += win[i];
  const pw = Array.from({ length: TONE_PARTS }, () => new Float64Array(TONE_POINTS));
  for (let j = 0; j < TONE_POINTS; j++) for (const o of [0.25, 0.75]) {
    const u = (j + o) / TONE_POINTS, p = power(mid, (startS + u * lenS) * rate, win), f = t.hz * Math.pow(2, pathAt(t, u));
    for (let h = 0; h < TONE_PARTS; h++) { const x = f * (h + 1); if (x > 14000) break; pw[h][j] += Math.max(0, peak(p, x, rate) - 1.5 * Math.sqrt(peak(p, x * 0.94, rate) * peak(p, x * 1.06, rate))) / 2; }
  }
  const top = Math.max(...pw.map((r) => Math.max(...r)));
  if (!(top > 0)) return null;
  let ms = 0; for (const r of pw) for (const v of r) ms += (2 * v) / (wp * wp) / TONE_POINTS;
  return { parts: pw.map((r) => Array.from(r, (v) => Math.max(-60, Math.round(100 * Math.log10(v / top + 1e-9)) / 10))), ms };
}

/** The glide on its own, mean square 1 (both sides the same). */
export function renderGlide(t: FxTone, lenS: number, rate: number, tilt = 0): Float32Array {
  const n = Math.max(1, Math.round(lenS * rate)), out = new Float32Array(n), ph = Array.from({ length: TONE_PARTS }, (_, h) => (h * 0.37) % 1);
  for (let i = 0; i < n; i++) {
    const u = i / n, f = t.hz * Math.pow(2, pathAt(t, u)), x = Math.min(TONE_POINTS - 1, Math.max(0, u * TONE_POINTS - 0.5)), a = Math.min(TONE_POINTS - 2, Math.floor(x)), q = x - a;
    for (let h = 0; h < TONE_PARTS; h++) {
      const g = f * (h + 1); if (g > rate * 0.4) break;
      ph[h] = (ph[h] + g / rate) % 1;
      const db = t.parts[h][a] * (1 - q) + t.parts[h][a + 1] * q;
      if (db > -58) out[i] += Math.pow(10, (db + tilt * 4 * Math.log2(g / 1000)) / 20) * Math.sin(2 * Math.PI * ph[h]);
    }
  }
  let e = 0; for (const v of out) e += v * v;
  const g = 1 / Math.sqrt(e / n + 1e-20); for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}

export function parseTone(v: unknown): FxTone | null {
  const o = (v ?? {}) as Record<string, unknown>, ok = (x: unknown, lo: number, hi: number): x is number => typeof x === "number" && x >= lo && x <= hi;
  if (!ok(o.hz, 30, 9000) || !ok(o.oct, -4, 4) || !ok(o.shape, 0.5, 3) || !ok(o.mix, 0, 1)) return null;
  if (!Array.isArray(o.parts) || o.parts.length !== TONE_PARTS || !o.parts.every((r) => Array.isArray(r) && r.length === TONE_POINTS && r.every((x) => ok(x, -60, 0)))) return null;
  return { hz: o.hz, oct: o.oct, shape: o.shape, mix: o.mix, parts: o.parts as number[][] };
}
