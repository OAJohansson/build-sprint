// From the looped part in memory to Make (S3, L157, L161): its note pattern, its features, the
// suggested settings for a preset and the A/B gain. Reads the transport's in-memory loop (which
// starts on a bar line) and keeps only numbers. Pure.
import type { Scale } from "@/lib/synths/theory";
import { measureFeatures, type PartFeatures } from "./features";
import { matchGain } from "./level";
import { readLine } from "./line";
import { suggestMacros, type Suggestion } from "./match";
import { estimatePattern, notesForLoop, type EstimatedPattern } from "./pattern";
import { isBuiltBass, synthParams, type Macros, type MakePresetId } from "./presets";
import { renderBass, secondsPer16th, type MakeNote } from "./render";

/** A pattern this sure of itself is folded into its repeat; under it the whole loop is kept. */
const REPEATS = 0.8;

/** The busiest stretch of up to 4 bars: enough to compare a sound on, and quick to render. */
function window4(p: EstimatedPattern): { notes: MakeNote[]; steps: number } {
  if (p.bars <= 4) return { notes: notesForLoop(p, p.bars * 16), steps: p.bars * 16 };
  let best = 0, most = -1;
  for (let b = 0; b + 4 <= p.bars; b += 4) { const n = p.notes.filter((x) => x.step >= b * 16 && x.step < (b + 4) * 16).length; if (n > most) { most = n; best = b; } }
  const cut = p.notes.filter((x) => x.step >= best * 16 && x.step < (best + 4) * 16).map((x) => ({ ...x, step: x.step - best * 16 }));
  return { notes: notesForLoop({ bars: 4, notes: cut }, 64), steps: 64 };
}

export type PartReading = { pattern: EstimatedPattern; features: PartFeatures; loopSteps: number; /** The dip under each beat, and the notes before their ends were trimmed (for building the sound). */ pump?: number[] | null; full?: MakeNote[] };

/** The part's pattern and features, or null when no pattern is found (no key, under a bar, silence). */
export function readPart(left: Float32Array, right: Float32Array, rate: number, bpm: number, key: string, scale: Scale, debug?: Parameters<typeof estimatePattern>[5]): PartReading | null {
  const mono = new Float32Array(Math.min(left.length, right.length));
  for (let i = 0; i < mono.length; i++) mono[i] = (left[i] + right[i]) / 2;
  const folded = estimatePattern(mono, rate, bpm, key, scale, debug);
  // A line that doesn't repeat is kept whole (22 Dec): folding it lost most of its notes.
  const line = folded && folded.confidence < REPEATS ? readLine(mono, rate, bpm, key, scale) : null;
  const pattern = line?.pattern ?? folded;
  if (!pattern || !pattern.notes.length) return null;
  const loopSteps = Math.floor(mono.length / rate / secondsPer16th(bpm) + 0.01);
  const onsets = notesForLoop(pattern, loopSteps).map((n) => n.step);
  return { pattern, features: measureFeatures(left, right, rate, bpm, onsets), loopSteps, ...(line ? { pump: line.pump, full: line.full } : {}) };
}

/** Suggested macros for a preset ("Suggest settings": the gold ticks). */
export function suggestFor(reading: PartReading, preset: MakePresetId, bpm: number, start?: Partial<Macros>): Suggestion {
  const w = window4(reading.pattern);
  return suggestMacros(reading.features, preset, w.notes, bpm, w.steps, { start });
}

/** "Mine" over the loop, at the original part's level (Y9). */
export function renderMine(reading: PartReading, preset: MakePresetId, macros: Macros, bpm: number, original: { left: Float32Array; right: Float32Array; rate: number }) {
  const r = renderBass(notesForLoop(reading.pattern, reading.loopSteps, isBuiltBass(preset)), synthParams(preset, macros), { bpm, steps: reading.loopSteps, rate: original.rate });
  const g = matchGain(original, r);
  for (let i = 0; i < r.left.length; i++) { r.left[i] *= g.gain; r.right[i] *= g.gain; }
  return { ...r, gainDb: g.db };
}
