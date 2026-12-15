// Melody & FX listening aids (Phase 8 slice 2, H3, L301): the looped "other" part sorted three ways
// by how its sound behaves, never by instrument. Held / Struck (harmonic-percussive split), Centre /
// Wide (mid / side), Low / Mid / High (bands). In every aid the last part is the "other" part minus
// the rest, so the parts sum back to it exactly (E6-style). Pure functions: the worker runs them on a
// copy of the loop (C2: nothing kept, stored or sent), and Node can run them in a test.
import { fft, hann } from "@/lib/make/dsp";
import { biquad, filtfilt } from "./drum-split";

export const AIDS = ["held", "stereo", "bands"] as const;
export type Aid = (typeof AIDS)[number];
export const AID_PARTS = ["held", "struck", "centre", "wide", "low", "mid", "high"] as const;
export type AidPart = (typeof AID_PARTS)[number];
export const PARTS_OF: Record<Aid, AidPart[]> = { held: ["held", "struck"], stereo: ["centre", "wide"], bands: ["low", "mid", "high"] };
export const AID_OF: Record<AidPart, Aid> = { held: "held", struck: "held", centre: "stereo", wide: "stereo", low: "bands", mid: "bands", high: "bands" };
export const isAidPart = (x: string): x is AidPart => (AID_PARTS as readonly string[]).includes(x);

/** The switch's words (design round 6, 1.4 / 1.5). */
export const AID_NAMES: Record<Aid, string> = { held: "Held / Struck", stereo: "Centre / Wide", bands: "Low / Mid / High" };
/** A lane's name, and the second line the Make menu shows under it (T266: every option a second line or none). */
export const AID_PART_NAMES: Record<AidPart, string> = { held: "Held", struck: "Struck", centre: "Centre", wide: "Wide", low: "Low", mid: "Mid", high: "High" };
export const AID_PART_LINES: Record<AidPart, string | null> = {
  held: "pads, chords, risers", struck: "stabs, plucks, hits", centre: null, wide: null,
  low: "under 250 Hz", mid: "250 Hz–2.5 kHz", high: "over 2.5 kHz",
};
/** Make's A label: "A · Original held sounds" (L306: honest, a listening aid, not "the pad"). */
export const AID_PART_A: Record<AidPart, string> = {
  held: "held sounds", struck: "struck sounds", centre: "centre", wide: "wide sounds", low: "low band", mid: "mid band", high: "high band",
};
/** Each lane's tip: what it holds, in plain words, and that it's a guide. */
export const AID_TIPS: Record<AidPart, string> = {
  held: "Sounds that ring on: pads, held chords, risers. A guide for your ears, not a real track.",
  struck: "Sounds that hit and fade: stabs, plucks, hits. A guide for your ears, not a real track.",
  centre: "What sits in the middle of the stereo picture, often the lead and the chords. A guide for your ears.",
  wide: "What spreads to the sides: often pads, reverb and effects. A guide for your ears.",
  low: "Under 250 Hz, without the bass (it has its own part). A guide for your ears.",
  mid: "250 Hz to 2.5 kHz: where most chords and leads sit. A guide for your ears.",
  high: "Over 2.5 kHz: air, shimmer, the top of the effects. A guide for your ears.",
};
export const AIDS_TIP = "Sorted by how the sound behaves, not by instrument: a guide for your ears, not the real tracks.";

export const AID_LOW_HZ = 250;
export const AID_HIGH_HZ = 2500;
/** HPSS: 2048-point frames, hop 512, medians over 17 frames (held) and 17 bins (struck). */
// shortcut: one fixed HPSS setting (17 × 17 medians, soft mask), not tuned per track; tune on E7's stems if Held / Struck move too little energy.
const N = 2048, HOP = 512, MED = 17;

/** Centre = what both sides share ((L+R)/2 on both); Wide = the rest (the side signal). */
export function midSide(left: Float32Array, right: Float32Array): Float32Array<ArrayBuffer>[][] {
  const n = left.length, cl = new Float32Array(n), cr = new Float32Array(n), wl = new Float32Array(n), wr = new Float32Array(n);
  for (let i = 0; i < n; i++) { const m = (left[i] + right[i]) / 2; cl[i] = m; cr[i] = m; wl[i] = left[i] - m; wr[i] = right[i] - m; }
  return [[cl, cr], [wl, wr]];
}

/** Low = LP 250 Hz, High = HP 2.5 kHz (zero-phase), Mid = the rest. */
export function bands3(left: Float32Array, right: Float32Array, rate: number): Float32Array<ArrayBuffer>[][] {
  // Two passes of a zero-phase Butterworth each side: 48 dB/oct, so a pad's body stays out of Low.
  const lp = biquad("lp", AID_LOW_HZ, rate), hp = biquad("hp", AID_HIGH_HZ, rate);
  const low = [left, right].map((x) => filtfilt(filtfilt(x, lp), lp));
  const high = [left, right].map((x) => filtfilt(filtfilt(x, hp), hp));
  const mid = [left, right].map((x, c) => { const m = new Float32Array(x.length); for (let i = 0; i < x.length; i++) m[i] = x[i] - low[c][i] - high[c][i]; return m; });
  return [low, mid, high];
}

/** Median of `k` values read by `get(j)` (small k; insertion sort into `buf`). */
function median(buf: Float32Array, k: number) {
  for (let i = 1; i < k; i++) { const v = buf[i]; let j = i - 1; while (j >= 0 && buf[j] > v) { buf[j + 1] = buf[j]; j--; } buf[j + 1] = v; }
  return buf[k >> 1];
}

/**
 * Held / Struck by harmonic-percussive separation (Fitzgerald 2010): on the mono magnitude
 * spectrogram, a median across time keeps what rings on (held), a median across frequency keeps
 * what hits (struck); a soft (Wiener) mask from the two goes over each channel. Struck = the part
 * minus Held, so they sum back exactly. `tick` is called now and then (progress, 0–1).
 */
export function heldStruck(left: Float32Array, right: Float32Array, tick?: (x: number) => void): Float32Array<ArrayBuffer>[][] {
  const n = left.length, bins = N / 2 + 1, frames = Math.ceil(n / HOP) + 1, w = hann(N);
  const re = new Float64Array(N), im = new Float64Array(N);
  // Frame f is centred on sample f·HOP.
  const load = (x: Float32Array, f: number) => {
    const at = f * HOP - N / 2;
    for (let i = 0; i < N; i++) { const j = at + i; re[i] = j >= 0 && j < n ? x[j] * w[i] : 0; im[i] = 0; }
  };
  const mag = new Float32Array(frames * bins);
  for (let f = 0; f < frames; f++) {
    for (const x of [left, right]) {
      load(x, f); fft(re, im);
      for (let k = 0; k < bins; k++) mag[f * bins + k] += Math.hypot(re[k], im[k]) / 2;
    }
  }
  tick?.(0.25);
  const mask = new Float32Array(frames * bins), buf = new Float32Array(MED), h = MED >> 1;
  for (let f = 0; f < frames; f++) {
    for (let k = 0; k < bins; k++) {
      for (let j = 0; j < MED; j++) { const g = Math.min(frames - 1, Math.max(0, f - h + j)); buf[j] = mag[g * bins + k]; }
      const H = median(buf, MED);
      for (let j = 0; j < MED; j++) { const b = Math.min(bins - 1, Math.max(0, k - h + j)); buf[j] = mag[f * bins + b]; }
      const P = median(buf, MED);
      const h2 = H * H, p2 = P * P;
      mask[f * bins + k] = h2 + p2 > 0 ? h2 / (h2 + p2) : 0.5;
    }
    if (f % 256 === 0) tick?.(0.25 + 0.5 * (f / frames));
  }
  // Masked iSTFT (Hann analysis and synthesis, hop N/4: the window-squared sum is 1.5).
  const held = [left, right].map((x) => {
    const y = new Float32Array(n), norm = new Float32Array(n);
    for (let f = 0; f < frames; f++) {
      load(x, f); fft(re, im);
      for (let k = 0; k < bins; k++) { const m = mask[f * bins + k]; re[k] *= m; im[k] *= m; }
      for (let k = 1; k < N / 2; k++) { re[N - k] = re[k]; im[N - k] = -im[k]; }
      for (let i = 0; i < N; i++) im[i] = -im[i];
      fft(re, im); // inverse = conj(fft(conj(X))) / N
      const at = f * HOP - N / 2;
      for (let i = 0; i < N; i++) { const j = at + i; if (j >= 0 && j < n) { y[j] += (re[i] / N) * w[i]; norm[j] += w[i] * w[i]; } }
    }
    for (let i = 0; i < n; i++) y[i] = norm[i] > 1e-6 ? y[i] / norm[i] : 0;
    return y;
  });
  tick?.(1);
  const struck = [left, right].map((x, c) => { const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = x[i] - held[c][i]; return s; });
  return [held, struck];
}

/** RMS level in dB of a stereo part (−120 when silent). */
export function levelDb(ch: Float32Array[]): number {
  let e = 0, n = 0;
  for (const x of ch) { for (let i = 0; i < x.length; i++) e += x[i] * x[i]; n += x.length; }
  return n && e > 0 ? Math.max(-120, 10 * Math.log10(e / n)) : -120;
}

/** The sum of an aid's parts against the part (dB re the part; −120 = exact). */
export function sumErrorDb(part: Float32Array[], parts: Float32Array[][]): number {
  let e = 0, r = 0;
  for (let c = 0; c < part.length; c++) {
    const x = part[c];
    for (let i = 0; i < x.length; i++) { let s = 0; for (const p of parts) s += p[c][i]; const d = s - x[i]; e += d * d; r += x[i] * x[i]; }
  }
  return r > 0 && e > 0 ? Math.max(-120, 10 * Math.log10(e / r)) : -120;
}
