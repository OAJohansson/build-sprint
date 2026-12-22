// Built basses in this browser (or a worker): the recipe rendered into one-shots, one per pitch, that the bass
// player uses like recordings; parseBuiltBass keeps only numbers in range.
import { HIT_BANDS, HIT_MS } from "./built-hit";
import { hash8 } from "./built-ids";
import { MAX_H, NOTE_MS, renderNote, type BuiltNotes, type NoteRecipe } from "./built-note";
import { hasKitSample, setKitSample } from "./kit-samples";
import { PUMP_POINTS } from "./line";
import { setBuiltBass, type BuiltBassId } from "./presets";

/** The bass's notes and its ducking under the beat. */
export type BuiltBass = BuiltNotes & { pump: number[] | null };

const recipes = new Map<string, BuiltBass>();
export const bassRecipe = (id: string): BuiltBass | null => recipes.get(id) ?? null;
export const builtBassId = (b: BuiltBass): BuiltBassId => `bass-built-${hash8(b)}`;

/** Makes the preset known (its pitches, its pump); `render` also makes its one-shots, for whoever plays it here. */
export function registerBuiltBass(id: string, b: BuiltBass, render = true): void {
  recipes.set(id, b);
  setBuiltBass(id, { pitches: b.notes.map((n) => n.midi), pump: b.pump });
  if (render) for (const n of b.notes) if (!hasKitSample(`${id}~${n.midi}`)) setKitSample(`${id}~${n.midi}`, renderNote(n), 44100);
}

const nums = (v: unknown, n: number, lo: number, hi: number): number[] | null =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi) ? (v as number[]) : null;
function parseNote(v: unknown): NoteRecipe | null {
  const o = (v ?? {}) as Record<string, unknown>, ok = (x: unknown, lo: number, hi: number): x is number => typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi;
  if (!ok(o.midi, 12, 96) || !Number.isInteger(o.midi) || !ok(o.ms, 10, 2000) || !ok(o.hold, 0, 16100)) return null;
  if (!Array.isArray(o.over) || !o.over.length || o.over.length > MAX_H || !Array.isArray(o.noise) || o.noise.length !== HIT_BANDS) return null;
  const turns = nums(o.turns, NOTE_MS.length, -200, 200), phase = nums(o.phase, o.over.length, -2, 2);
  const over = o.over.map((r) => nums(r, NOTE_MS.length, -200, 40)), noise = o.noise.map((r) => nums(r, HIT_MS.length, -200, 40));
  if (!turns || !phase || over.some((r) => !r) || noise.some((r) => !r)) return null;
  return { midi: o.midi, turns, phase, over: over as number[][], noise: noise as number[][], ms: o.ms, hold: o.hold };
}
/** A saved bass recipe we can trust, or null. */
export function parseBuiltBass(v: unknown): BuiltBass | null {
  const o = (v ?? {}) as Record<string, unknown>;
  if (o.v !== 1 || !Array.isArray(o.notes) || !o.notes.length || o.notes.length > 5) return null;
  const notes = o.notes.map(parseNote);
  if (notes.some((n) => !n)) return null;
  const pump = o.pump == null ? null : nums(o.pump, PUMP_POINTS, -60, 0);
  if (o.pump != null && !pump) return null;
  return { v: 1, notes: notes as NoteRecipe[], heard: typeof o.heard === "number" ? o.heard : 0, pump };
}
