// Built bass sounds (built-sounds-design.md): the notes of a one-note-at-a-time part, measured as numbers
// (how loud each overtone is over the note, its pitch curve, the noise on top) and rendered into fresh
// one-shots, one per pitch played, that the bass player uses like recordings. Numbers only (C2).
import { midiToHz } from "@/lib/synths/theory";
import { HIT_BANDS, HIT_MS, hitLevels, levelsAt, renderNoise, splitBands, PRE, N } from "./built-hit";

const RATE = 44100;
/** Times (ms) an overtone's level is read at. */
export const NOTE_MS = [0, 6, 14, 24, 38, 56, 80, 112, 155, 210, 280, 370, 490, 640, 830, 1080];
export const MAX_H = 72;
/** Overtones are read up to here; above it the note is noise bands. */
const TOP_HZ = 6000;

export type NoteRecipe = {
  /** MIDI pitch these numbers were read at. */
  midi: number;
  /** Turns ahead of the plain pitch at NOTE_MS (a glide, the song's tuning). */
  turns: number[];
  /** [overtone][NOTE_MS] level, dB re full scale (−120 = none). */
  over: number[][];
  /** Each overtone's phase against the first, turns. */
  phase: number[];
  /** Noise level per band at HIT_MS, dB. */
  noise: number[][];
  ms: number;
  /** Longest time it's held, ms: past the readings the last levels go on. */
  hold: number;
};
export type BuiltNotes = { v: 1; notes: NoteRecipe[]; heard: number };
export type PlayedNote = { t: number; midi: number; durS: number; vel: number };

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const r = (x: number, k: number) => Math.round(x * k) / k;
const lin = (d: number) => Math.pow(10, d / 20);

/** Overtones 1…H of f0 in a window of `x` centred on `c`: complex levels, phases counted from `zero`. */
function overtones(x: Float32Array, c: number, zero: number, f0: number, H: number, half: number) {
  const re = new Float64Array(H), im = new Float64Array(H), a = Math.max(0, c - half), b = Math.min(x.length - 1, c + half);
  let sum = 0;
  const w = new Float64Array(b - a + 1);
  for (let i = a; i <= b; i++) { const v = 0.5 + 0.5 * Math.cos((Math.PI * (i - c)) / (half + 1)); w[i - a] = v; sum += v; }
  for (let h = 0; h < H; h++) {
    const om = (2 * Math.PI * f0 * (h + 1)) / RATE, cr = Math.cos(om), ci = -Math.sin(om);
    let pr = Math.cos(om * (a - zero)), pi = -Math.sin(om * (a - zero)), R = 0, I = 0;
    for (let i = a; i <= b; i++) {
      const v = x[i] * w[i - a];
      R += v * pr; I += v * pi;
      const t = pr * cr - pi * ci; pi = pr * ci + pi * cr; pr = t;
    }
    re[h] = (2 * R) / sum; im[h] = (2 * I) / sum;
  }
  return { re, im };
}

function at(xs: number[], ys: ArrayLike<number>, t: number, from: { i: number }) {
  while (from.i < xs.length - 2 && t >= xs[from.i + 1]) from.i++;
  const i = from.i, u = Math.min(1, Math.max(0, (t - xs[i]) / (xs[i + 1] - xs[i])));
  return ys[i] + (ys[i + 1] - ys[i]) * u;
}

/** The pitched part alone, `len` samples at 44.1 kHz. */
function renderOver(n: NoteRecipe, len: number): Float32Array {
  const o = new Float32Array(len), f0 = midiToHz(n.midi), dev = new Float64Array(len), p = { i: 0 };
  // Past the last reading the pitch goes on as it was (the song's tuning).
  const T = NOTE_MS.length, end = NOTE_MS[T - 1], slope = (n.turns[T - 1] - n.turns[T - 4]) / (end - NOTE_MS[T - 4]);
  for (let i = 0; i < len; i++) { const ms = (i / RATE) * 1000; dev[i] = (f0 * i) / RATE + (ms > end ? n.turns[T - 1] + slope * (ms - end) : at(NOTE_MS, n.turns, ms, p)); }
  n.over.forEach((row, h) => {
    if (row.every((v) => v <= -118)) return;
    const lv = row.map((v) => (v <= -118 ? 0 : lin(v))), q = { i: 0 };
    const turn = Math.min(len, Math.ceil((end / 1000) * RATE) + 1);
    for (let i = 0; i < turn; i++) o[i] += at(NOTE_MS, lv, (i / RATE) * 1000, q) * Math.cos(2 * Math.PI * ((h + 1) * dev[i] + n.phase[h]));
    if (turn >= len || !lv[T - 1]) return;
    // Held on: a steady tone, turned step by step (much quicker than a cosine each).
    const w = 2 * Math.PI * (h + 1) * (dev[turn] - dev[turn - 1]), cr = Math.cos(w), ci = Math.sin(w), a0 = 2 * Math.PI * ((h + 1) * dev[turn] + n.phase[h]);
    let x = lv[T - 1] * Math.cos(a0), y = lv[T - 1] * Math.sin(a0);
    for (let i = turn; i < len; i++) { o[i] += x; const t = x * cr - y * ci; y = x * ci + y * cr; x = t; }
  });
  for (let i = 0; i < Math.min(len, 44); i++) o[i] *= i / 44;
  return o;
}

/** A note as a one-shot at 44.1 kHz, at the level it was measured at (times `gain`). */
export function renderNote(n: NoteRecipe, gain = 1): Float32Array {
  const len = Math.round((Math.max(n.ms, n.hold) / 1000) * RATE), x = renderOver(n, len), noise = renderNoise(n.noise, len);
  for (let i = 0; i < noise.length; i++) x[i] += noise[i];
  const f = Math.min(len, 441);
  for (let i = 0; i < f; i++) x[len - 1 - i] *= i / f;
  if (gain !== 1) for (let i = 0; i < len; i++) x[i] *= gain;
  return x;
}

/** One pitch's recipe from its notes. */
function recipe(x: Float32Array, notes: PlayedNote[], midi: number): NoteRecipe | null {
  const f0 = midiToHz(midi), H = Math.min(MAX_H, Math.floor(TOP_HZ / f0)), half = Math.round((1.35 * RATE) / f0);
  const list = notes.length > 16 ? notes.filter((_, i) => i % Math.ceil(notes.length / 16) === 0) : notes;
  const starts = list.map((n) => Math.round(n.t * RATE));
  const T = NOTE_MS.length;
  const reads = list.map((n, k) => {
    const s = starts[k];
    return NOTE_MS.map((ms) => {
      const c = Math.max(s + half, s + Math.round((ms / 1000) * RATE)); // never before the note: its first moments read its first full window
      return ms / 1000 > n.durS + 0.005 || c + half >= x.length ? null : overtones(x, c, s, f0, H, half);
    });
  });
  const last = NOTE_MS.reduce((a, _, i) => (reads.some((q) => q[i]) ? i : a), -1);
  if (last < 1) return null;
  // Each note's own level is taken out (its velocity carries it), so soft and loud notes agree.
  const power = reads.map((q) => { let e = 0, n = 0; q.forEach((o) => { if (o && n < 6) { n++; for (let h = 0; h < H; h++) e += o.re[h] ** 2 + o.im[h] ** 2; } }); return Math.sqrt(e / Math.max(1, n)) + 1e-9; });
  const unit = median(power.map((p, k) => p / Math.max(0.2, list[k].vel)));
  const over = Array.from({ length: H }, (_, h) => NOTE_MS.map((_, i) => {
    const v = reads.flatMap((q, k) => { const o = q[i]; return o ? [Math.hypot(o.re[h], o.im[h]) / power[k]] : []; });
    return v.length ? 20 * Math.log10(median(v) * unit + 1e-9) : NaN;
  }));
  for (const row of over) for (let i = 1; i < T; i++) if (Number.isNaN(row[i])) row[i] = row[i - 1];
  // The pitch curve, from the strongest of the first overtones: how its phase runs against the plain pitch.
  const lead = [0, 1, 2].filter((h) => h < H).reduce((a, h) => (over[h][3] > over[a][3] + 3 ? h : a), 0);
  const turns = [0];
  for (let i = 1; i < T; i++) {
    const d = reads.flatMap((q) => {
      const a = q[i - 1], b = q[i];
      if (!a || !b) return [];
      const x = (Math.atan2(b.im[lead], b.re[lead]) - Math.atan2(a.im[lead], a.re[lead])) / (2 * Math.PI);
      return [(x - Math.round(x)) / (lead + 1)];
    });
    turns.push(turns[i - 1] + (d.length ? median(d) : i > 1 ? (turns[i - 1] - turns[i - 2]) * ((NOTE_MS[i] - NOTE_MS[i - 1]) / (NOTE_MS[i - 1] - NOTE_MS[i - 2])) : 0));
  }
  // Phases against the first overtone, averaged round the circle.
  const phase = Array.from({ length: H }, (_, h) => {
    let R = 0, I = 0;
    for (const q of reads) for (const i of [2, 3, 4]) { const o = q[i]; if (!o) continue; const p = Math.atan2(o.im[h], o.re[h]) - ((h + 1) * Math.atan2(o.im[lead], o.re[lead])) / (lead + 1); R += Math.cos(p); I += Math.sin(p); }
    return r(Math.atan2(I, R) / (2 * Math.PI), 1e3);
  });
  const ms = Math.min(NOTE_MS[T - 1], median(list.map((n) => n.durS)) >= 0.9 ? 1080 : Math.max(...list.map((n) => n.durS)) * 1000 + 60);
  const out: NoteRecipe = { midi, turns: turns.map((v) => r(v, 1e4)), over, phase, noise: Array.from({ length: HIT_BANDS }, () => HIT_MS.map(() => -90)), ms: Math.round(ms), hold: Math.round(Math.min(16, Math.max(...notes.map((n) => n.durS))) * 1000 + 60) };
  // Render, measure in the drum bands as the notes were, and correct: the bands see the first
  // milliseconds that a window long enough for the overtones can't. Under 250 Hz the overtones stand.
  const all = starts.map((s, k) => hitLevels(x, s).map((row) => row.map((v) => v - 20 * Math.log10(power[k] / unit))));
  const durMs = median(list.map((n) => n.durS)) * 1000;
  const want = all[0].map((row, b) => row.map((_, i) => median(all.map((h) => h[b][i]))));
  const top = Math.max(...want.flat()), cut = top - 70;
  const bandOf = (h: number) => Math.min(HIT_BANDS - 1, Math.max(0, Math.floor((Math.log(((h + 1) * f0) / 60) / Math.log(300)) * HIT_BANDS)));
  for (let it = 0; it < 5; it++) {
    const y = new Float32Array(N);
    y.set(renderOver(out, N - PRE), PRE);
    const tone = splitBands(y).map((b) => levelsAt(b, PRE));
    if (it < 3) {
      out.over = out.over.map((row, h) => {
        const b = bandOf(h);
        if ((h + 1) * f0 < 250) return row;
        return row.map((v, i) => {
          if (NOTE_MS[i] > durMs) return v;
          const j = HIT_MS.reduce((a, t, k) => (Math.abs(t - NOTE_MS[i]) < Math.abs(HIT_MS[a] - NOTE_MS[i]) ? k : a), 0);
          return v + Math.max(-9, Math.min(9, 0.8 * (want[b][j] - 10 * Math.log10(tone[b][j] + 1e-12))));
        });
      });
      continue;
    }
    // What the overtones leave open (breath, clicks, hiss above them) is noise.
    out.noise = want.map((row, b) => row.map((v, i) => {
      const left = Math.pow(10, v / 10) - tone[b][i], fromHz = 60 * Math.pow(300, b / HIT_BANDS);
      return v < cut || HIT_MS[i] > durMs || fromHz < 250 || left < Math.pow(10, v / 10) * 0.2 ? -90 : r(10 * Math.log10(left), 10);
    }));
  }
  out.over = out.over.map((row) => row.map((v) => (v < top - 70 ? -120 : r(v, 10))));
  return out;
}

/** Measures the part's notes into recipes: one for each of the (up to five) pitches heard most. */
export function buildNotes(x: Float32Array, notes: PlayedNote[]): BuiltNotes | null {
  const by = new Map<number, PlayedNote[]>();
  for (const n of notes) if (n.t >= 0 && n.durS > 0.05 && n.t * RATE + 4000 < x.length) by.set(n.midi, [...(by.get(n.midi) ?? []), n]);
  // A pitch heard only softly or once is mostly other sounds bleeding in: those play the nearest good one.
  const weight = (v: PlayedNote[]) => v.reduce((a, n) => a + n.vel ** 2 * Math.min(0.5, n.durS), 0);
  const most = [...by].sort((a, b) => weight(b[1]) - weight(a[1])), top = most.length ? weight(most[0][1]) : 0;
  const out = most.filter(([, v]) => weight(v) >= top * 0.12).slice(0, 5).map(([m, v]) => {
    const loud = Math.max(...v.map((n) => n.vel)), good = v.filter((n) => n.vel >= loud * 0.4);
    return recipe(x, good, m);
  }).filter((v): v is NoteRecipe => !!v).sort((a, b) => a.midi - b.midi);
  if (!out.length) return null;
  // Bring the loudest to a steady level, keeping the pitches' balance.
  const peak = Math.max(...out.map((n) => renderNote({ ...n, hold: 0 }).reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  const g = 20 * Math.log10(0.9 / Math.max(1e-6, peak));
  for (const n of out) { n.over = n.over.map((row) => row.map((v) => (v <= -120 ? -120 : r(v + g, 10)))); n.noise = n.noise.map((row) => row.map((v) => (v <= -90 ? -90 : r(Math.max(-89, v + g), 10)))); }
  return { v: 1, notes: out, heard: notes.length };
}
