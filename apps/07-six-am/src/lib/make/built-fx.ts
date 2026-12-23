// Built effects (built-sounds-design.md): a riser, a hit or a fall from the song, as the noise it's made of.
// Noise fills every frequency while chords and voices sit on a few, so in each of 24 bands the quieter bins
// are the effect's own level; what the section already had (its steady hiss) is taken off. Played back as
// fresh noise with that shape. Numbers only (C2).
// A note gliding up or down with it (a synth riser) is built beside it (built-tone.ts).
// shortcut: a pitched sub drop is too low and too quick for either, so the usual Sub drop stays the start there.
import { buildGlide, hearGlide, parseTone, renderGlide, type FxTone } from "./built-tone";
import { fft, hann, toMono } from "./dsp";

export const FX_BANDS = 24, FX_POINTS = 28;
const LO = 200, HI = 16000, W = 4096;
export type FxRecipe = {
  v: 1;
  row: "impact" | "down" | "riser";
  bars: number;
  /** Level [band][time], dB beside the loudest; −60 = nothing. */
  bands: number[][];
  /** Side against middle, 0–1. */
  width: number;
  /** Its loudness beside the loop's (RMS over the event), dB. */
  level: number;
  /** The note gliding up or down in it, if there is one. */
  tone?: FxTone;
};
/** Where each time point sits in the event, 0–1: close together at the hit, or at a riser's top. */
export const fxAt = (row: FxRecipe["row"], i: number) => { const u = i / (FX_POINTS - 1); return row === "riser" ? 1 - Math.pow(1 - u, 1.6) : Math.pow(u, 2.2); };
const edge = (b: number) => LO * Math.pow(HI / LO, b / FX_BANDS);

/** The noise's power per band around sample `c`: the quieter quarter of the band's bins, scaled to a noise's mean. */
function floorAt(x: Float32Array, c: number, rate: number, win: Float64Array | Float32Array): Float64Array {
  const re = new Float64Array(W), im = new Float64Array(W), out = new Float64Array(FX_BANDS), a = Math.round(c - W / 2);
  for (let i = 0; i < W; i++) { const j = a + i; re[i] = j >= 0 && j < x.length ? x[j] * win[i] : 0; }
  fft(re, im);
  for (let b = 0; b < FX_BANDS; b++) {
    const k0 = Math.ceil((edge(b) * W) / rate), k1 = Math.min(W / 2, Math.ceil((edge(b + 1) * W) / rate)), p: number[] = [];
    for (let k = k0; k < k1; k++) p.push(re[k] * re[k] + im[k] * im[k]);
    p.sort((m, n) => m - n);
    // For noise a bin's power is exponentially spread: its lower quartile is 0.288 of the mean.
    out[b] = p.length ? p[Math.floor(p.length / 4)] / 0.288 : 0;
  }
  return out;
}

/** How far the noise must climb, jump or fall (dB) to count as an effect. */
// shortcut: picked on known effects mixed into two songs' chords (12 planted, 24 empty places); check against real drops when the owner names some.
export const FX_HEARD_DB = 9;
/** Is there an effect at `atS` (a hit's or a fall's start, a riser's end), and how long is it? Up to 4 bars, inside `loopS`. */
export function hearFx(L: Float32Array, R: Float32Array, rate: number, row: FxRecipe["row"], atS: number, barS: number, loopS: number): { bars: number; db: number } | null {
  const win = hann(W), mid = toMono(L, R), slot = barS / 8, up = row === "riser";
  const n = Math.min(32, Math.floor((up ? atS : loopS - atS) / slot + 1e-6));
  if (n < 6) return null;
  // The noise from 1 kHz up, slot by slot, going away from the join.
  const db = Array.from({ length: n }, (_, i) => {
    let e = 0;
    for (const q of [0.25, 0.5, 0.75]) { const f = floorAt(mid, (up ? atS - (i + 1 - q) * slot : atS + (i + q) * slot) * rate, rate, win); for (let b = 9; b < FX_BANDS; b++) e += f[b]; }
    return 10 * Math.log10(e / 3 + 1e-12);
  });
  // Every beat's hats leak into the parts, so a slot counts with its neighbour's lower level.
  const lv = db.map((v, i) => (i ? Math.min(v, db[i - 1]) : v)), top = Math.max(lv[0], lv[1]), sorted = [...lv].sort((a, b) => a - b), low = sorted[Math.floor(n * 0.2)];
  if (top - low < FX_HEARD_DB) return null;
  let len = lv.findIndex((v, i) => i > 0 && v <= low + 3);
  if (len < 0) len = n;
  if (len < (row === "impact" ? 5 : 6)) return null;
  // It has to go steadily, not jump about.
  const seg = lv.slice(0, len + 1), mt = (seg.length - 1) / 2, mv = seg.reduce((a, b) => a + b, 0) / seg.length;
  let xy = 0, xx = 0, yy = 0;
  seg.forEach((v, i) => { xy += (i - mt) * (v - mv); xx += (i - mt) ** 2; yy += (v - mv) ** 2; });
  if (xy / Math.sqrt(xx * yy + 1e-9) > -0.75) return null;
  // A hit or a fall starts at the join: it stands out from just before it (the loop goes round).
  if (!up) { let e = 0; const c = atS >= slot ? atS - slot / 2 : loopS - slot / 2, f = floorAt(mid, c * rate, rate, win); for (let b = 9; b < FX_BANDS; b++) e += f[b]; if (row === "impact" && top - 10 * Math.log10(e + 1e-12) < 6) return null; }
  return { bars: Math.max(0.5, len / 8), db: Math.round((top - low) * 10) / 10 };
}

/** Hears and builds in one go: the noise, the gliding note, or both. `atS` as in hearFx. */
export function fxFromSong(L: Float32Array, R: Float32Array, rate: number, row: FxRecipe["row"], atS: number, barS: number, loopS: number, mixRmsDb: number): FxRecipe | null {
  const up = row === "riser", h = hearFx(L, R, rate, row, atS, barS, loopS), mid = toMono(L, R), g = row === "impact" ? null : hearGlide(mid, rate, up, atS, barS, loopS);
  const from = (bars: number) => (up ? atS - bars * barS : atS), noise = (bars: number) => buildFx(L, R, rate, row, from(bars), bars * barS, bars, mixRmsDb);
  if (!g) return h ? noise(h.bars) : null;
  const t = buildGlide(mid, rate, g.tone, from(g.bars), g.bars * barS), n = h ? noise(g.bars) : null;
  if (!t) return h ? noise(h.bars) : null;
  const nm = n ? Math.pow(10, (n.level + mixRmsDb) / 10) : 0, level = 10 * Math.log10(t.ms + nm + 1e-20) - mixRmsDb;
  if (level < -45) return null;
  const tone: FxTone = { hz: Math.round(g.tone.hz * 10) / 10, oct: Math.round(g.tone.oct * 1000) / 1000, shape: g.tone.shape, mix: Math.round((t.ms / (t.ms + nm)) * 1000) / 1000, parts: t.parts };
  return { v: 1, row, bars: g.bars, width: n?.width ?? 0, level: Math.min(6, Math.round(level * 10) / 10), bands: n?.bands ?? Array.from({ length: FX_BANDS }, () => new Array<number>(FX_POINTS).fill(-60)), tone };
}

/** An effect's recipe from the parts that carry it, between `startS` and `startS + lenS`, or null when there's no noise of its own there. */
export function buildFx(L: Float32Array, R: Float32Array, rate: number, row: FxRecipe["row"], startS: number, lenS: number, bars: number, mixRmsDb: number): FxRecipe | null {
  const win = hann(W), mid = toMono(L, R), side = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) side[i] = (L[i] - R[i]) / 2;
  const mean = (x: Float32Array, a: number, b: number) => { const n = Math.max(1, Math.min(16, Math.round(((b - a) * rate) / 1024))), o = new Float64Array(FX_BANDS); for (let i = 0; i < n; i++) { const f = floorAt(x, (a + ((i + 0.5) / n) * (b - a)) * rate, rate, win); for (let q = 0; q < FX_BANDS; q++) o[q] += f[q] / n; } return o; };
  // What was there without it: before a riser starts, after a hit or a fall has gone.
  const span = Math.max(0.25, lenS * 0.2), base = row === "riser" ? mean(mid, Math.max(0, startS - span), Math.max(span, startS)) : mean(mid, Math.min(L.length / rate - span, startS + lenS), Math.min(L.length / rate, startS + lenS + span));
  const pw: Float64Array[] = [];
  let m = 0, s = 0;
  for (let i = 0; i < FX_POINTS; i++) {
    const lo = i ? (fxAt(row, i - 1) + fxAt(row, i)) / 2 : 0, hi = i < FX_POINTS - 1 ? (fxAt(row, i) + fxAt(row, i + 1)) / 2 : 1;
    const f = mean(mid, startS + lo * lenS, startS + hi * lenS), g = mean(side, startS + lo * lenS, startS + hi * lenS);
    pw.push(f.map((v, b) => (v > base[b] * 1.5 ? v - base[b] : 0)));
    for (let b = 0; b < FX_BANDS; b++) if (f[b] > base[b] * 3) { m += f[b]; s += g[b]; }
  }
  const peak = Math.max(...pw.map((f) => Math.max(...f)));
  if (!(peak > 0) || m <= 0) return null;
  // Its loudness: a band's power per bin × its bins, meaned over the event's time.
  let e = 0;
  for (let i = 0; i < FX_POINTS; i++) { const w = (i < FX_POINTS - 1 ? fxAt(row, i + 1) : 1) - (i ? fxAt(row, i - 1) : 0); for (let b = 0; b < FX_BANDS; b++) e += ((pw[i][b] * ((edge(b + 1) - edge(b)) * W)) / rate) * (w / 2); }
  let wp = 0; for (let i = 0; i < W; i++) wp += win[i] * win[i];
  const rms = 10 * Math.log10((2 * e) / (W * wp) + 1e-20), level = Math.round((rms - mixRmsDb) * 10) / 10;
  if (level < -45) return null;
  return { v: 1, row, bars: Math.round(bars * 100) / 100, width: Math.round(Math.min(1, Math.sqrt(s / m)) * 100) / 100, level: Math.min(6, level), bands: Array.from({ length: FX_BANDS }, (_, b) => pw.map((f) => Math.round(Math.max(-60, 10 * Math.log10(f[b] / peak + 1e-9)) * 10) / 10)) };
}

/** The effect as fresh noise, `lenS` long. tilt −1…1 darkens or brightens; fall (octaves) slides it down over the event; low −1…1 thins or thickens the bottom. */
export function renderBuiltFx(r: FxRecipe, lenS: number, rate: number, o: { tilt?: number; fall?: number; low?: number; width?: number } = {}): [Float32Array, Float32Array] {
  const n = Math.max(1, Math.round(lenS * rate)), L = new Float32Array(n), R = new Float32Array(n), S = 1024, H = 256, wd = o.width ?? r.width;
  let seed = 90210 + r.bands[5].reduce((a, v) => Math.imul(a, 31) + Math.round(v * 10), 7);
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const win = hann(S), at = Array.from({ length: FX_POINTS }, (_, i) => fxAt(r.row, i));
  const level = (b: number, u: number) => { const row = r.bands[Math.min(FX_BANDS - 1, Math.max(0, b))]; let i = 0; while (i < FX_POINTS - 2 && at[i + 1] < u) i++; const q = Math.min(1, Math.max(0, (u - at[i]) / (at[i + 1] - at[i]))); return row[i] + (row[i + 1] - row[i]) * q; };
  for (let p = -S / 2; p < n; p += H) {
    const u = Math.min(1, Math.max(0, (p + S / 2) / n)), re = new Float64Array(S), im = new Float64Array(S), shift = ((o.fall ?? 0) * u * FX_BANDS) / Math.log2(HI / LO);
    for (let k = 2; k < S / 2; k++) {
      const f = (k * rate) / S;
      if (f < LO * 0.9 || f > HI) continue;
      const x = (Math.log(f / LO) / Math.log(HI / LO)) * FX_BANDS - 0.5 + shift, b = Math.floor(x), q = x - b;
      if (b >= FX_BANDS) continue;
      const v = level(b, u) * (1 - q) + level(b + 1, u) * q;
      if (v <= -59) continue;
      const a = Math.pow(10, (v + (o.tilt ?? 0) * 4 * Math.log2(f / 2000) + (f < 600 ? (o.low ?? 0) * 9 : 0)) / 20);
      // The middle in the real half, the side in the imaginary one: two real signals from one transform.
      const ma = 2 * Math.PI * rnd(), sa = 2 * Math.PI * rnd(), mr = a * Math.cos(ma), mi = a * Math.sin(ma), sr = a * wd * Math.cos(sa), si = a * wd * Math.sin(sa);
      re[k] = mr - si; im[k] = mi + sr; re[S - k] = mr + si; im[S - k] = -mi + sr;
    }
    fft(re, im);
    for (let j = 0; j < S; j++) { const i = p + j; if (i < 0 || i >= n) continue; L[i] += win[j] * (re[j] + im[j]); R[i] += win[j] * (re[j] - im[j]); }
  }
  let e = 0; for (let i = 0; i < n; i++) e += L[i] * L[i] + R[i] * R[i];
  const mix = r.tone?.mix ?? 0, g = e > 0 ? (0.1 * Math.sqrt(1 - mix)) / Math.sqrt(e / (2 * n)) : 0, fade = rate * 0.005;
  const line = r.tone && mix > 0 ? renderGlide(r.tone, lenS, rate, o.tilt) : null, tg = 0.1 * Math.sqrt(mix);
  for (let i = 0; i < n; i++) { const x = Math.min(1, (n - i) / fade, r.row === "impact" ? 1 : (i + 1) / fade); const y = line ? line[i] * tg : 0; L[i] = (L[i] * g + y) * x; R[i] = (R[i] * g + y) * x; }
  return [L, R];
}

/** A saved recipe we can trust, or null. */
export function parseFxRecipe(v: unknown): FxRecipe | null {
  const o = (v ?? {}) as Record<string, unknown>, ok = (x: unknown, lo: number, hi: number): x is number => typeof x === "number" && x >= lo && x <= hi;
  if (o.v !== 1 || (o.row !== "impact" && o.row !== "down" && o.row !== "riser") || !ok(o.bars, 0.1, 16) || !ok(o.width, 0, 1) || !ok(o.level, -60, 6)) return null;
  if (!Array.isArray(o.bands) || o.bands.length !== FX_BANDS || !o.bands.every((r) => Array.isArray(r) && r.length === FX_POINTS && r.every((x) => ok(x, -60, 0)))) return null;
  const tone = o.tone === undefined ? undefined : parseTone(o.tone);
  if (tone === null) return null;
  return { v: 1, row: o.row, bars: o.bars, width: o.width, level: o.level, bands: o.bands as number[][], ...(tone ? { tone } : {}) };
}
