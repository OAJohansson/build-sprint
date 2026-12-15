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

/**
 * The switch's words. U9-6: the switch names what each aid sorts by, the lanes name the parts, so no
 * name shows twice.
 */
export const AID_NAMES: Record<Aid, string> = { held: "By sustain", stereo: "By width", bands: "By pitch range" };
/** A lane's name, and the second line under it in Listen and in the Make menu (U9-1, T266: every option a second line). */
export const AID_PART_NAMES: Record<AidPart, string> = { held: "Held", struck: "Struck", centre: "Centre", wide: "Wide", low: "Low", mid: "Mid", high: "High" };
/** U9-2: plain words on screen, Hz only in the tips. L322: Struck and Wide say what they really hold. */
export const AID_PART_LINES: Record<AidPart, string> = {
  held: "pads, chords, risers", struck: "the attack of each hit", centre: "often the lead", wide: "what differs left and right",
  low: "deep body", mid: "where chords sit", high: "air and shimmer",
};
/** Make's A label: "A · Original held sounds" (L306: honest, a listening aid, not "the pad"; U9-5: "… sounds" throughout). */
export const AID_PART_A: Record<AidPart, string> = {
  held: "held sounds", struck: "struck sounds", centre: "centre sounds", wide: "wide sounds", low: "low sounds", mid: "mid sounds", high: "high sounds",
};
/** Each lane's tip: what it holds, in plain words (Hz here only), and that it's a guide. */
export const AID_TIPS: Record<AidPart, string> = {
  held: "Sounds that ring on: pads, held chords, risers, and the ringing tails of plucks and stabs. A guide for your ears, not a real track.",
  struck: "The attack of each hit: the click and bite at the start of stabs, plucks and hits. Their ringing tail stays in Held. A guide for your ears, not a real track.",
  centre: "What both speakers share: often the lead and the chords. A guide for your ears.",
  wide: "What differs between left and right: often pads, reverb and effects spread wide. A sound that is wide but similar on both sides stays partly in Centre. A guide for your ears.",
  low: "Under 250 Hz: the deep body of chords and pads. On some songs part of the bass ends up here too. A guide for your ears.",
  mid: "250 Hz to 2.5 kHz: where most chords and leads sit. A guide for your ears.",
  high: "Over 2.5 kHz: air, shimmer, the top of the effects. A guide for your ears.",
};
export const AIDS_TIP = "Sorted by how the sound behaves, not by instrument: a guide for your ears, not the real tracks.";

export const AID_LOW_HZ = 250;
export const AID_HIGH_HZ = 2500;
const EDGE_K = Math.pow(Math.SQRT2 - 1, 0.25); // 0.802: (f/fc)^4 = √2 − 1 gives |H|² = 1/√2
/** HPSS: 2048-point frames, hop 512, medians over 17 frames (held) and 17 bins (struck). */
// shortcut: one fixed HPSS setting (17 × 17 medians, soft mask). L322 fix round on the real loops: a
// longer time median, a percentile floor and a look-ahead floor (200 ms) each won Struck only by losing
// Held (best: Struck 19/21 with Held 0/12); this keeps Held (10/12) and Struck is worded as the attacks.
// Upgrade with a learned held / struck model, or onsets from a pitch tracker.
const N = 2048, HOP = 512, MED = 17;


/** One channel through a per-bin mask (frames × bins), Hann analysis and synthesis, weighted overlap-add. */
function maskedIstft(x: Float32Array, mask: Float32Array, frames: number, bins: number): Float32Array<ArrayBuffer> {
  const n = x.length, w = hann(N), re = new Float64Array(N), im = new Float64Array(N);
  const y = new Float32Array(n), norm = new Float32Array(n);
  for (let f = 0; f < frames; f++) {
    const at = f * HOP - N / 2;
    for (let i = 0; i < N; i++) { const j = at + i; re[i] = j >= 0 && j < n ? x[j] * w[i] : 0; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < bins; k++) { const m = mask[f * bins + k]; re[k] *= m; im[k] *= m; }
    for (let k = 1; k < N / 2; k++) { re[N - k] = re[k]; im[N - k] = -im[k]; }
    for (let i = 0; i < N; i++) im[i] = -im[i];
    fft(re, im);
    for (let i = 0; i < N; i++) { const j = at + i; if (j >= 0 && j < n) { y[j] += (re[i] / N) * w[i]; norm[j] += w[i] * w[i]; } }
  }
  for (let i = 0; i < n; i++) y[i] = norm[i] > 1e-6 ? y[i] / norm[i] : 0;
  return y;
}

/**
 * Centre = what both sides share ((L+R)/2 on both); Wide = the rest (the side signal, "what differs
 * between left and right"). L322 (slice 2 fix round): a per-bin coherence mask (Avendano & Jot 2004)
 * was tried on the real loops and moved wide pads no better (4/19 at ±4 frames, 11/19 only by breaking
 * Centre, 0/11), so mid / side stays and the words say what it is.
 */
export function centreWide(left: Float32Array, right: Float32Array) { return midSide(left, right); }

export function midSide(left: Float32Array, right: Float32Array): Float32Array<ArrayBuffer>[][] {
  const n = left.length, cl = new Float32Array(n), cr = new Float32Array(n), wl = new Float32Array(n), wr = new Float32Array(n);
  for (let i = 0; i < n; i++) { const m = (left[i] + right[i]) / 2; cl[i] = m; cr[i] = m; wl[i] = left[i] - m; wr[i] = right[i] - m; }
  return [[cl, cr], [wl, wr]];
}

/** Low = LP 250 Hz, High = HP 2.5 kHz (zero-phase), Mid = the rest. */
export function bands3(left: Float32Array, right: Float32Array, rate: number): Float32Array<ArrayBuffer>[][] {
  // Two passes of a zero-phase Butterworth each side: 48 dB/oct, so a pad's body stays out of Low.
  // Run twice, a 2nd-order Butterworth is −6 dB where |H|² = 1/√2: fc = edge / 0.802 (LP) and edge × 0.802 (HP),
  // so the −6 dB points sit at the stated edges (slice 2 grade: they were at ~200 Hz and ~3 kHz).
  const lp = biquad("lp", AID_LOW_HZ / EDGE_K, rate), hp = biquad("hp", AID_HIGH_HZ * EDGE_K, rate);
  const low = [left, right].map((x) => filtfilt(filtfilt(x, lp), lp));
  const high = [left, right].map((x) => filtfilt(filtfilt(x, hp), hp));
  const mid = [left, right].map((x, c) => { const m = new Float32Array(x.length); for (let i = 0; i < x.length; i++) m[i] = x[i] - low[c][i] - high[c][i]; return m; });
  return [low, mid, high];
}

/** Median of the first `k` values of `buf` (sorts them; insertion sort, small k). */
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
  const held = [left, right].map((x) => maskedIstft(x, mask, frames, bins));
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
