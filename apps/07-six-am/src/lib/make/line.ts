// The bass line as it's really played over the whole loop (22 Dec): the older reader (pattern.ts) folds the
// loop into a pattern of up to 4 bars, which loses a line that changes, and hears a bass ducking under the
// kick as new notes. This keeps every note, and reads the ducking ("pump") on its own. Pure.
import type { Scale } from "@/lib/synths/theory";
import { estimatePattern, type EstimatedPattern } from "./pattern";
import { secondsPer16th, type MakeNote } from "./render";

type Step = { onset: boolean; midi: number | null; level: number; rise: number };
export type BassLine = {
  pattern: EstimatedPattern;
  /** The dip under each beat, dB at PUMP_POINTS places over one beat (0 = none); null when it doesn't pump. */
  pump: number[] | null;
  /** The notes with their untrimmed lengths, for measuring the sound. */
  full: MakeNote[];
};
export const PUMP_POINTS = 16;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/** Notes from the 16ths: held while the pitch holds, new when it changes or when it's struck again after a gap. */
export function notesFromSteps(steps: Step[]): MakeNote[] {
  const top = median([...steps.map((s) => s.level)].sort((a, b) => b - a).slice(0, Math.max(4, steps.length >> 3)));
  const live = (s: Step) => s.level > top - 24;
  const m = steps.map((s) => (live(s) && s.midi !== null ? Math.round(s.midi) : null));
  // One step off the pitch between two that agree is the kick bleeding in, not a note.
  for (let k = 1; k + 1 < m.length; k++) if (live(steps[k]) && m[k - 1] !== null && m[k - 1] === m[k + 1] && m[k] !== m[k - 1]) m[k] = m[k - 1];
  // A loud step with no clear pitch takes its neighbour's.
  for (let k = 0; k < m.length; k++) if (m[k] === null && steps[k].level > top - 14) m[k] = m[k - 1] ?? m[k + 1] ?? null;
  const out: MakeNote[] = [];
  let from = -1, low = 0;
  const end = (k: number) => {
    if (from < 0) return;
    const lv = steps.slice(from, k).map((s) => s.level), peak = Math.max(...lv);
    let dur = k - from;
    while (dur > 1 && steps[from + dur - 1].level < peak - 18) dur--;
    out.push({ step: from, midi: m[from]!, dur, vel: Math.round(Math.max(0.15, Math.min(1, Math.pow(10, (peak - top) / 20))) * 100) / 100 });
    from = -1;
  };
  for (let k = 0; k < m.length; k++) {
    if (m[k] === null) { end(k); continue; }
    const again = from >= 0 && steps[k].onset && low < steps[k].level - 16;
    if (from >= 0 && (m[k] !== m[from] || again)) end(k);
    if (from < 0) { from = k; low = steps[k].level; }
    low = Math.min(low, steps[k].level);
    if (steps[k].onset) low = steps[k].level;
  }
  end(m.length);
  return out;
}

/** The dip under the beat, from notes held over two beats or more. */
export function readPump(x: Float32Array, rate: number, bpm: number, notes: MakeNote[], offsetMs: number): number[] | null {
  const sps = secondsPer16th(bpm), P = PUMP_POINTS, beat = sps * 4, got: number[][] = Array.from({ length: P }, () => []);
  for (const n of notes) {
    if (n.dur < 6) continue;
    const b0 = Math.ceil((n.step + 0.5) / 4), b1 = Math.floor((n.step + n.dur) / 4);
    for (let b = b0; b < b1; b++) {
      const lv = Array.from({ length: P }, (_, i) => {
        const a = Math.round((b * beat + offsetMs / 1000 + (i / P) * beat) * rate), len = Math.round(0.024 * rate);
        let e = 0;
        for (let k = a - (len >> 1); k < a + (len >> 1); k++) e += (x[k] ?? 0) ** 2;
        return 10 * Math.log10(e / len + 1e-9);
      });
      const top = Math.max(...lv);
      lv.forEach((v, i) => got[i].push(v - top));
    }
  }
  if (got[0].length < 4) return null;
  const c = got.map(median), top = Math.max(...c), out = c.map((v) => Math.round((v - top) * 10) / 10);
  return Math.min(...out) < -3 ? out : null;
}

/** Each note's real length to a quarter of a 16th: from its start until it falls 15 dB under its own loudest moment. */
export function trimNotes(x: Float32Array, rate: number, bpm: number, notes: MakeNote[], offsetMs: number): MakeNote[] {
  const q = (secondsPer16th(bpm) * rate) / 4, w = Math.round(rate * 0.012);
  const level = (at: number) => { let e = 0; for (let i = at - w; i < at + w; i++) e += (x[i] ?? 0) ** 2; return 10 * Math.log10(e / (2 * w) + 1e-9); };
  return notes.map((n) => {
    if (n.dur > 6) return n;
    const s = (offsetMs / 1000) * rate + n.step * 4 * q, lv = Array.from({ length: Math.round(n.dur * 4) + 1 }, (_, i) => level(Math.round(s + (i + 0.5) * q)));
    const peak = Math.max(...lv), k = lv.indexOf(peak);
    let end = k + 1;
    while (end < lv.length && lv[end] > peak - 15) end++;
    return { ...n, dur: Math.max(0.5, Math.min(n.dur, end / 4)) };
  });
}

/** The whole line and its pump; null when the part has no readable notes. */
export function readLine(x: Float32Array, rate: number, bpm: number, key: string, scale: Scale): BassLine | null {
  let steps: Step[] = [];
  const p = estimatePattern(x, rate, bpm, key, scale, (s) => { steps = s; });
  if (!p) return null;
  const bars = Math.floor(steps.length / 16), size = [1, 2, 4, 8, 16].filter((b) => b <= bars).pop();
  if (!size) return null;
  const notes = notesFromSteps(steps.slice(0, size * 16));
  if (!notes.length) return null;
  return { pattern: { ...p, bars: size as EstimatedPattern["bars"], notes: trimNotes(x, rate, bpm, notes, p.offsetMs) }, pump: readPump(x, rate, bpm, notes, p.offsetMs), full: notes };
}
