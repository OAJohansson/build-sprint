// Drums apart (Phase 8 slice 1, H1, H2, H5, H8): the drum part of a looped section in three finer
// parts, Kick, Claps & snares, Hats & shakers, plus a "rest" so the parts always sum back to the
// drums part (E6). Pure numbers: the worker runs the model (drumsplit.worker.ts) and calls these;
// the transport plays the result. Rights (C2): the arrays are the in-memory loop's, never kept.

export const DRUM_SUBS = ["kick", "claps", "hats"] as const;
export type DrumSub = (typeof DRUM_SUBS)[number];
/** How the drums were split: the MDX23C model (WebGPU), or rough pitch bands (no WebGPU, H8). */
export type SplitMethod = "model" | "bands";

/** Lane names (H5: "Hats & shakers" never claims to be the hi-hat alone). */
export const SUB_NAMES: Record<SplitMethod, Record<DrumSub, string>> = {
  model: { kick: "Kick", claps: "Claps & snares", hats: "Hats & shakers" },
  // U8-7: a band says which drum it mostly holds, without a hover.
  bands: { kick: "Low band · mostly kick", claps: "Mid band · mostly claps", hats: "High band · mostly hats" },
};

/**
 * MDX23C's six outputs (kick, snare, toms, hh, ride, crash) as Six AM's three parts (L304):
 * kick → Kick, snare → Claps & snares, hh + ride + crash → Hats & shakers. Toms go to the hidden
 * rest (slice 1 grade, 15 Dec: on Tgheer the toms output was mostly the clap, and adding it made
 * Hats & shakers half claps, leak −6.4 → +5.4 dB). Indexes into drumsep-dsp.ts DRUM_PARTS.
 */
export const MODEL_GROUPS: Record<DrumSub, number[]> = { kick: [0], claps: [1], hats: [3, 4, 5] };

/**
 * The rest: drums − kick − claps − hats, per channel, so kick + claps + hats + rest is the drums
 * part exactly (E6). It plays only while all three parts are on (transport setDrumParts), so the
 * whole kit sounds as before and a part heard alone has no extra residue in it.
 */
export function restOf(drums: Float32Array[], parts: Float32Array[][]): Float32Array<ArrayBuffer>[] {
  return drums.map((d, ch) => {
    const r = new Float32Array(d.length);
    for (let i = 0; i < d.length; i++) {
      let s = d[i];
      for (const p of parts) s -= p[ch][i];
      r[i] = s;
    }
    return r;
  });
}

/** Energy of `a` relative to `ref`, dB (−120 floor): how big the rest is next to the drums. */
export function relDb(a: Float32Array[], ref: Float32Array[]): number {
  let ea = 0, er = 0;
  for (let c = 0; c < ref.length; c++) for (let i = 0; i < ref[c].length; i++) { ea += a[c][i] * a[c][i]; er += ref[c][i] * ref[c][i]; }
  return er > 0 ? Math.max(-120, 10 * Math.log10(ea / er + 1e-12)) : -120;
}

// ── Honest labels (H5) ────────────────────────────────────────────────────────────────────────────

/** Frame size for the envelopes the unsure rule reads (~46 ms at 44.1 kHz). */
export const ENV_FRAME = 2048;

/** Energy per frame (both channels), the only thing the unsure rule reads. */
export function envelope(left: Float32Array, right: Float32Array, frame = ENV_FRAME): Float32Array {
  const n = Math.floor(left.length / frame);
  const out = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let e = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) e += left[i] * left[i] + right[i] * right[i];
    out[f] = e;
  }
  return out;
}

/** Why a part is unsure: too quiet against the whole drums part, another part leaks in (by
 *  envelope), and/or too much of it sits lower than the part should (by spectrum: "muddy"). */
export type Unsure = { quiet: boolean; leakFrom: DrumSub | null; muddy?: boolean };

/**
 * The rule (H5, L310; first guesses, retuned after the slice 1 grade):
 * - **quiet**: the part holds less than QUIET_DB (−18 dB) of the drums part's energy;
 * - **muddy** (spectral): too much of the part's energy sits below where it should be (LOW_CHECK):
 *   Claps & snares with more than 25 % below 1 kHz, Hats & shakers with more than 10 % below 2 kHz.
 *   On the five graded loops (spike MDX23C outputs, 15 Dec): claps 13–14 % on Tgheer (pass) vs
 *   34–39 % on Riesling (fail: congas and timpani under a quiet snare) and 70 % on Chardonnay (its
 *   snare sits in the kick stem); hats 2–3 % on Tgheer and Chardonnay vs 15 % on riesling2 (fail).
 *   It can't see bright percussion in the hats (riesling1, 5 %), so the word stays "unsure";
 * - **leak**: the part's energy envelope is close to a scaled copy of a louder part's (cosine
 *   similarity of the two envelopes ≥ LEAK_COS, 0.85). A clap that lands on every other kick
 *   scores about 0.7 (it shares half the kick's hits, which house claps do on 2 and 4); a part
 *   that has the kick on all four beats scores near 1. Only a louder part leaks into a quieter
 *   one, because bleed is always smaller than its source; the louder one stays sure.
 * A part with neither is null (sure). Silent drums: every part is quiet.
 */
// shortcut: every threshold here is a first guess from five loops of three songs (slice 1 grade,
// 15 Dec); the hats one has little margin (10 % between 5 % and 15 %). Retune on more loops (E15).
export const QUIET_DB = -18;
export const LEAK_COS = 0.85;
/** Per part: the frequency below which energy is checked, and the largest share that is still sure. */
export const LOW_CHECK: Partial<Record<DrumSub, { hz: number; max: number }>> = { claps: { hz: 1000, max: 0.25 }, hats: { hz: 2000, max: 0.1 } };

/**
 * @param lowShare per part, the share (0–1) of its energy below LOW_CHECK[part].hz (lowShare()).
 */
export function unsureParts(env: Record<DrumSub, Float32Array>, drums: Float32Array, lowShare: Partial<Record<DrumSub, number>> = {}): Record<DrumSub, Unsure | null> {
  const total = sum(drums);
  const energy = Object.fromEntries(DRUM_SUBS.map((p) => [p, sum(env[p])])) as Record<DrumSub, number>;
  const out = {} as Record<DrumSub, Unsure | null>;
  for (const p of DRUM_SUBS) {
    const quiet = total <= 0 || 10 * Math.log10(energy[p] / total + 1e-12) < QUIET_DB;
    let leakFrom: DrumSub | null = null, best = LEAK_COS;
    for (const q of DRUM_SUBS) {
      if (q === p || energy[q] <= energy[p]) continue; // only a louder part leaks into this one
      const c = cosine(env[p], env[q]);
      if (c >= best) { best = c; leakFrom = q; }
    }
    const check = LOW_CHECK[p], share = lowShare[p];
    const muddy = !!check && share !== undefined && share > check.max;
    out[p] = quiet || leakFrom || muddy ? { quiet, leakFrom, muddy } : null;
  }
  return out;
}

const WORDS: Record<DrumSub, string> = { kick: "kick", claps: "claps", hats: "hats" };

/** The sentence behind "unsure" (hover and screen readers): "The claps are quiet here and the hats leak in." */
export function unsureText(p: DrumSub, u: Unsure): string {
  if (!u.quiet && !u.leakFrom && u.muddy) {
    return p === "hats" ? "Much of this sits lower than hats and shakers do: other sounds may be mixed in."
      : "Much of this sits lower than a clap or snare: other drums or percussion may be mixed in.";
  }
  const quiet = `The ${WORDS[p]} ${p === "kick" ? "is" : "are"} quiet here`;
  const leak = u.leakFrom ? `the ${WORDS[u.leakFrom]} ${u.leakFrom === "kick" ? "leaks" : "leak"} in` : "";
  if (u.quiet && leak) return `${quiet} and ${leak}.`;
  if (u.quiet) return `${quiet}.`;
  return `${leak.charAt(0).toUpperCase()}${leak.slice(1)}.`;
}

function sum(a: Float32Array) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; }

function cosine(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

/** Share (0–1) of a stereo part's energy below `hz` (zero-phase 2nd-order low-pass, run twice). */
export function lowShare(left: Float32Array, right: Float32Array, rate: number, hz: number): number {
  let lo = 0, all = 0;
  for (const x of [left, right]) {
    const l = filtfilt(x, biquad("lp", hz, rate));
    for (let i = 0; i < x.length; i++) { lo += l[i] * l[i]; all += x[i] * x[i]; }
  }
  return all > 0 ? Math.min(1, lo / all) : 0;
}

// ── Rough split: pitch bands (H8, no WebGPU) ─────────────────────────────────────────────────────

/** Band edges (Hz): under LOW is "mostly the kick", over HIGH "mostly hats and shakers". */
export const BAND_LOW_HZ = 150;
export const BAND_HIGH_HZ = 5000;

/**
 * Low / Mid / High by zero-phase filtering (a 2nd-order Butterworth run forward and backward):
 * low = LP(150 Hz), high = HP(5 kHz), mid = drums − low − high, so the bands sum back exactly.
 * Returns [low, mid, high], each [left, right].
 */
export function bandSplit(left: Float32Array, right: Float32Array, rate: number): Float32Array<ArrayBuffer>[][] {
  const low = [left, right].map((x) => filtfilt(x, biquad("lp", BAND_LOW_HZ, rate)));
  const high = [left, right].map((x) => filtfilt(x, biquad("hp", BAND_HIGH_HZ, rate)));
  const mid = [left, right].map((x, ch) => {
    const m = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) m[i] = x[i] - low[ch][i] - high[ch][i];
    return m;
  });
  return [low, mid, high];
}

export type Coef = { b0: number; b1: number; b2: number; a1: number; a2: number };

/** RBJ cookbook low- or high-pass, Q = 1/√2 (Butterworth). */
export function biquad(kind: "lp" | "hp", f: number, rate: number): Coef {
  const w = (2 * Math.PI * f) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2);
  const a0 = 1 + al;
  const b1 = kind === "lp" ? 1 - c : -(1 + c);
  const b0 = kind === "lp" ? (1 - c) / 2 : (1 + c) / 2;
  return { b0: b0 / a0, b1: b1 / a0, b2: b0 / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0 };
}

function run(x: Float32Array, k: Coef, out: Float32Array, reverse: boolean) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const n = x.length;
  for (let j = 0; j < n; j++) {
    const i = reverse ? n - 1 - j : j;
    const y = k.b0 * x[i] + k.b1 * x1 + k.b2 * x2 - k.a1 * y1 - k.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
}

export function filtfilt(x: Float32Array, k: Coef): Float32Array<ArrayBuffer> {
  const a = new Float32Array(x.length), b = new Float32Array(x.length);
  run(x, k, a, false);
  run(a, k, b, true);
  return b;
}

/**
 * U8-7: why the split is rough, in plain words (the worker's `why` is technical: "no WebGPU in this
 * browser", "WebGPU couldn't run the model: …", "WebGPU switched off for this run").
 */
export function roughReason(why: string | null | undefined): string {
  if (!why) return "This browser can’t run the drum splitter, so these are rough pitch bands: low, mid and high.";
  if (/switched off/i.test(why)) return "The drum splitter is switched off for this test, so these are rough pitch bands: low, mid and high.";
  if (/couldn.t run|failed/i.test(why)) return "The drum splitter couldn’t start in this browser, so these are rough pitch bands: low, mid and high. Another browser (Chrome or Edge) may split properly.";
  return "This browser has no graphics acceleration for the drum splitter, so these are rough pitch bands: low, mid and high. Chrome or Edge on a recent computer splits properly.";
}
