// A library sound in a Studio track (S5, L158, L172, L174): a copy of the sound's settings (preset,
// six macros, the MIDI note pattern with its key, scale and BPM) plus the library id it came from,
// so it stays editable in the Studio and a later library edit never changes the song. It plays
// in the track's key and tempo: the pattern is transposed from the sound's key to the track's and
// rendered by the Make synth (render.ts) one pass at the track's tempo; the Studio loops that
// buffer over the block. Pure, unit tested (lib-loop.test.ts).
import { legacyTrack, type LaneType } from "@/lib/studio-lanes";
import { inScale, pitchClass, type Scale } from "@/lib/synths/theory";
import { DRUM_BARS, MAX_DRUM_NOTES, MAX_MELODY_NOTES, MELODY_BARS, parseChordMarks, parseNotes, type DrumBars, type LibPart, type LibrarySound } from "./library";
import type { ChordMark } from "./chords-mine";
import { clampFxMacros, fxPassBars, fxPreset, fxRowOf, isBuiltFx, isFxPreset, registerFx, renderFxRow, type FxMacros, type FxPresetId } from "./fx-synth";
import { clampPolyMacros, isBuiltPoly, isMelodyPreset, kindOf, melodyPreset, melodyRowOf, registerSavedPoly, renderPolyRow, type MelodyPresetId, type PolyMacros } from "./poly-synth";
import { parseBuilt, registerBuilt } from "./built";
import { parseBuiltBass, registerBuiltBass, type BuiltBass } from "./built-bass";
import { isBuiltId } from "./built-ids";
import { parseFxRecipe, type FxRecipe } from "./built-fx";
import { parsePoly, type PolyRecipe } from "./built-poly";
import type { BuiltHit } from "./built-hit";
import { clampDrumMacros, drumSoundName, isDrumSoundId, isKitId, laneRowOf, renderDrumRow, type DrumLaneRow, type DrumMacros, type DrumSoundId } from "./drum-synth";
import { notesForLoop, snapToKey } from "./pattern";
import { bassPreset, isBassPreset, isBuiltBass, clampMacros, synthParams, type Macros, type MakePresetId } from "./presets";
import { renderBass, type MakeNote, type Rendered } from "./render";
import { rmsDb } from "./level";

type LibLoopBase = {
  id: string;
  source: "lib";
  name: string;
  /** One pass, in bars (the pattern's). */
  bars: 1 | 2 | 4;
  /** The lane type it belongs in, and the old lane (0–3) that type plays through. */
  type: LaneType;
  lane: 0 | 1 | 2 | 3;
  /** The library sound it was copied from, or null when that's unknown. */
  libId: string | null;
  pattern: { bars: 1 | 2 | 4; notes: MakeNote[] };
  /** Its level in the song it was built from (mid RMS over a pass, dB), so a laid-out song keeps its balance; else the row's usual one. */
  level?: number;
  /** The key, scale and tempo the pattern was saved in; the track's are used to play it. */
  key: string;
  scale: Scale;
  bpm: number;
};
export type BassLoop = Omit<LibLoopBase, "bars" | "pattern"> & { bars: DrumBars; pattern: { bars: DrumBars; notes: MakeNote[]; built?: BuiltBass } } & { preset: MakePresetId; macros: Macros };
/** Phase 5: one drum row (kick, clap & snare or hats) with its own knobs; plays at the track's tempo, in no key. */
export type DrumLoop = Omit<LibLoopBase, "bars" | "pattern"> & { bars: DrumBars; pattern: { bars: DrumBars; notes: MakeNote[]; built?: BuiltHit }; preset: DrumSoundId; macros: DrumMacros };
/** Phase 5 slice 2: one melody row (Chords or Lead) with the poly synth's knobs; its notes are in
 *  `key` (moved to the track's key on play, as a bass); a pass of up to 16 bars (a progression). */
export type MelodyLoop = Omit<LibLoopBase, "bars" | "pattern"> & { bars: 1 | 2 | 4 | 8 | 16; pattern: { bars: 1 | 2 | 4 | 8 | 16; notes: MakeNote[]; chords?: ChordMark[]; built?: PolyRecipe }; preset: MelodyPresetId; macros: PolyMacros };
/** Slice 3: one FX row, one event per pass, on the track's root; always on an FX lane. */
export type FxLoop = Omit<LibLoopBase, "bars" | "pattern"> & { bars: 1 | 2 | 4 | 8; pattern: { bars: 1 | 2 | 4 | 8; notes: MakeNote[]; built?: FxRecipe }; preset: FxPresetId; macros: FxMacros };
export type LibLoop = BassLoop | DrumLoop | MelodyLoop | FxLoop;
export const isFxLoop = (l: LibLoop): l is FxLoop => isFxPreset(l.preset);
export const isDrumLoop = (l: LibLoop): l is DrumLoop => isDrumSoundId(l.preset);
export const isMelodyLoop = (l: LibLoop): l is MelodyLoop => isMelodyPreset(l.preset);

/** The lane type a library part drops into (Make only makes bass today; the rest are guesses
 *  until Make makes them: drums → Percussion, other → Lead). */
export const PART_LANE: Record<LibPart, LaneType> = { bass: "bass", drums: "perc", other: "lead", vocals: "vocals" };
/** Phase 5 (P9): a drum row lands on its own lane (L216); Phase 7 (L272): a kit's shaker / percussion on Percussion. */
export const DRUM_ROW_LANE: Record<DrumLaneRow, LaneType> = { kick: "kick", clap: "clap", hats: "hats", perc: "perc" };
/** The lane type a library sound drops into: a drum row's own lane, else its part's. */
export const libLaneType = (s: Pick<LibrarySound, "part" | "preset">): LaneType =>
  isDrumSoundId(s.preset) ? DRUM_ROW_LANE[laneRowOf(s.preset)] : isMelodyPreset(s.preset) ? melodyLaneType(s.preset) : isFxPreset(s.preset) ? "fx" : PART_LANE[s.part];
/** Slice 2 (P9): the Lead row → Lead; Chords as a pad → Pads; Chords as stabs, keys or plucks → Chords. */
export const melodyLaneType = (id: MelodyPresetId): LaneType => (melodyRowOf(id) === "lead" ? "lead" : kindOf(id) === "pad" ? "pads" : "chords");

const levelOf = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? { level: Math.round(Math.max(-50, Math.min(-12, v)) * 10) / 10 } : {});
const newId = () => `s${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

/** A track's own copy of a library sound, for a lane of `type` (its part's type by default). */
export function libLoopFrom(s: LibrarySound & { level?: number }, type: LaneType = libLaneType(s), id = newId()): LibLoop {
  return {
    id, source: "lib", name: s.name, bars: s.pattern.bars, type, lane: legacyTrack(type), libId: s.id,
    preset: s.preset, macros: { ...s.macros }, pattern: { bars: s.pattern.bars, notes: s.pattern.notes.map((n) => ({ ...n })), ...("chords" in s.pattern && s.pattern.chords ? { chords: s.pattern.chords.map((c) => ({ ...c })) } : {}), ...("built" in s.pattern && s.pattern.built ? { built: s.pattern.built } : {}) },
    key: s.key, scale: s.scale, bpm: s.bpm, ...levelOf(s.level),
  } as LibLoop;
}

/** A block's sound edited in the Studio (preset and macros only; the pattern stays). */
export function editLibLoop(l: LibLoop, edit: { preset?: MakePresetId | DrumSoundId | MelodyPresetId | FxPresetId; macros?: Partial<Macros> | DrumMacros | PolyMacros | FxMacros }): LibLoop {
  if (isFxLoop(l)) {
    const preset = isFxPreset(edit.preset) && fxRowOf(edit.preset) === fxRowOf(l.preset) ? edit.preset : l.preset;
    const macros = clampFxMacros(preset, { ...l.macros, ...edit.macros });
    // The pass grows or shrinks with the event's length (a 4-bar riser needs a 4-bar block).
    const bars = fxPassBars(preset, macros);
    return { ...l, preset, macros, bars, pattern: { ...l.pattern, bars, notes: l.pattern.notes.map((n) => ({ ...n, dur: bars * 16 })) } };
  }
  if (isMelodyLoop(l)) {
    // A melody row stays on its row; its lane stays as dropped.
    const preset = isMelodyPreset(edit.preset) && melodyRowOf(edit.preset) === melodyRowOf(l.preset) ? edit.preset : l.preset;
    return { ...l, preset, macros: clampPolyMacros(preset, { ...l.macros, ...edit.macros }) };
  }
  if (isDrumLoop(l)) {
    // A drum row stays on its row (its lane depends on it).
    const preset = isDrumSoundId(edit.preset) && laneRowOf(edit.preset) === laneRowOf(l.preset) ? edit.preset : l.preset;
    return { ...l, preset, macros: clampDrumMacros(preset, { ...l.macros, ...edit.macros }) };
  }
  const preset = isBassPreset(edit.preset) ? edit.preset : l.preset;
  return { ...l, preset, macros: clampMacros(preset, { ...l.macros, ...(edit.macros as Partial<Macros>) }) };
}

// ── Key ─────────────────────────────────────────────────────────────────────────────────────────

const mod = (n: number, m: number) => ((n % m) + m) % m;

/**
 * Semitones to move a pattern from its key to the track's, −6…+5 (the nearest way, down on a tie,
 * so a bass stays low). Same scale: tonic onto tonic. A minor sound in a major track goes to the
 * track's relative minor (and major into minor to the relative major), which has the same notes,
 * so the line keeps its own mood and every note is in the track's scale.
 */
export function transposeSemis(from: { key: string; scale: Scale }, to: { key: string; scale: Scale }): number {
  const a = pitchClass(from.key), b = pitchClass(to.key);
  if (a === null || b === null) return 0;
  const target = from.scale === to.scale ? b : from.scale === "minor" ? b + 9 : b + 3;
  const up = mod(target - a, 12);
  return up >= 6 ? up - 12 : up;
}

/** The pattern's notes in the track's key: moved by transposeSemis, then any note still outside
 *  the track's scale (a passing note) snapped to the nearest one in it. */
export function notesInKey(l: Pick<LibLoop, "pattern" | "key" | "scale">, key: string, scale: Scale): MakeNote[] {
  const semis = transposeSemis(l, { key, scale });
  const tonic = pitchClass(key) ?? 9;
  // K9 (Phase 6): a chords sound saved with its chord names keeps every note (a G7's F, a borrowed
  // chord): it moves with the key and is never snapped. Older sounds snap as before (K12).
  if ("chords" in l.pattern && l.pattern.chords?.length) return l.pattern.notes.map((n) => ({ ...n, midi: n.midi + semis }));
  return l.pattern.notes.map((n) => {
    const m = n.midi + semis;
    return { ...n, midi: inScale(m, tonic, scale) ? m : snapToKey(m, tonic, scale) };
  });
}

// ── Tempo and length ─────────────────────────────────────────────────────────────────────────────

/** Bars per phrase: house is built in 8-bar phrases (the ruler's numbers, timeline.tsx). */
export const PHRASE = 8;

/** The first bar of the phrase holding `bar` (1, 9, 17, …). */
export const phraseStart = (bar: number, phrase = PHRASE) => 1 + Math.floor((Math.max(1, Math.floor(bar)) - 1) / phrase) * phrase;

/** A dropped block's length: whole passes filling one phrase (at least one pass), never past the
 *  track's last bar. 0 when not even one pass fits from `start`. */
export function dropLength(passBars: number, start: number, total: number, phrase = PHRASE): number {
  const room = total - start + 1;
  const passes = Math.max(1, Math.floor(phrase / passBars));
  return Math.max(0, Math.min(passes, Math.floor(room / passBars))) * passBars;
}

/**
 * One pass of the block in the track's key at the track's tempo, rendered by the Make synth: the
 * notes sit on the track's 16ths (the pattern is in 16ths, not seconds, so a new tempo only changes
 * the 16th's length; the wobble follows the beat too), and the pass is exactly `bars` bars long.
 * Each note lasts until the next and the Length macro shortens it, as in Make (L174).
 */
export function renderLibPass(l: LibLoop, track: { key: string; scale: Scale; bpm: number }, rate = 44100): Rendered {
  const steps = l.bars * 16;
  // A drum row: its hits at their steps and swing offsets, at the track's tempo; drums have no key.
  if (isDrumLoop(l)) return renderDrumRow(l.preset, l.macros, l.pattern.notes, { bpm: track.bpm, steps, rate });
  // A melody row: its notes moved to the track's key (as a bass), at their steps and offsets, held as read.
  // An FX row: its event at its note's step (a riser ending at the pass's end), on the track's root.
  if (isFxLoop(l) && l.pattern.built) registerFx(l.pattern.built, l.preset);
  if (isFxLoop(l)) return renderFxRow(l.preset, l.macros, { bpm: track.bpm, steps, key: track.key, atStep: l.pattern.notes[0]?.step ?? 0, rate });
  if (isMelodyLoop(l)) { if (l.pattern.built) registerSavedPoly(l.preset, l.pattern.built); return renderPolyRow(l.preset, l.macros, notesInKey(l, track.key, track.scale), { bpm: track.bpm, steps, rate }); }
  const notes = notesForLoop({ bars: l.bars, notes: notesInKey(l, track.key, track.scale) }, steps, isBuiltBass(l.preset));
  return renderBass(notes, synthParams(l.preset, l.macros), { bpm: track.bpm, steps, rate });
}

/**
 * The level a library block plays at before its lane's trim and fader: −23 dB RMS (mid) over the
 * pass. Calibrated by ear-equivalent on the Studio's master meter (26 Oct, S5): the crate's bass
 * loops read −27…−29 dB through the bass lane, and a pass at −23 reads about −29 there (the meter's
 * short window reads a steady Make line lower than its true RMS). Make's own level varies by preset
 * and Drive; in the Studio each sound starts level with the crate, and the lane fader does the rest.
 */
export const LIB_LEVEL_DB = -23;
const MAX_LIFT_DB = 18, MAX_CUT_DB = 40;

/** The pass's level as the crate was measured: RMS of the mid, (L+R)/2 (Width is side signal). */
export function midRmsDb(r: { left: Float32Array; right: Float32Array; rate: number }): number {
  const mid = Float32Array.from(r.left, (x, i) => (x + r.right[i]) / 2);
  return rmsDb({ left: mid, right: mid, rate: r.rate });
}

/** Phase 5: a drum row's level in a Studio block (mid RMS over the pass): a kick sits higher than a clap, a clap than hats. */
// shortcut: per-row levels set by reasoning about a house mix (kick loudest, hats ~8 dB under), not measured against the crate's drum loops; measure them like LIB_LEVEL_DB if the owner finds a lane too loud.
export const DRUM_LIB_LEVEL_DB: Record<DrumLaneRow, number> = { kick: -21, clap: -25, hats: -29, perc: -27 };
/** The level a library block plays at: LIB_LEVEL_DB for a bass, its row's for a drum. */
// shortcut: melody block levels set by reasoning (chords a little under the bass, a lead a little over the chords), not measured against the crate's chord loops.
export const MELODY_LIB_LEVEL_DB: Record<"chords" | "pads" | "lead", number> = { chords: -27, pads: -28, lead: -26 };
// shortcut: FX blocks sit at −26 dB mid RMS over the pass, by reasoning (under chords), not measured against the crate's FX loops.
export const FX_LIB_LEVEL_DB = -26;
export const libLevelDb = (l: Pick<LibLoop, "preset" | "level">) =>
  l.level !== undefined ? l.level : isFxPreset(l.preset) ? FX_LIB_LEVEL_DB : isDrumSoundId(l.preset) ? DRUM_LIB_LEVEL_DB[laneRowOf(l.preset)] : isMelodyPreset(l.preset) ? MELODY_LIB_LEVEL_DB[melodyLaneType(l.preset) as "chords" | "pads" | "lead"] : LIB_LEVEL_DB;

/** The pass scaled to `target` (LIB_LEVEL_DB; a silent pass, a pattern with no notes, stays as it is). */
export function levelled(r: Rendered, target = LIB_LEVEL_DB, lift = MAX_LIFT_DB): Rendered {
  const now = midRmsDb(r);
  if (now < -90) return r;
  const g = Math.pow(10, Math.min(lift, Math.max(-MAX_CUT_DB, target - now)) / 20);
  return { left: r.left.map((x) => x * g), right: r.right.map((x) => x * g), rate: r.rate };
}

/** Phase 7: the recordings a block plays from (a sampled drum or bass); they must be loaded before its pass renders. */
export function libLoopSampleIds(l: Pick<LibLoop, "preset"> & { pattern?: LibLoop["pattern"] }): string[] {
  // A built sound is rendered from the recipe it was saved with.
  if (isBuiltId(l.preset) && l.pattern && "built" in l.pattern && l.pattern.built && "main" in l.pattern.built) registerBuilt(l.preset, l.pattern.built);
  if (isKitId(l.preset)) return [l.preset];
  if (isBuiltBass(l.preset) && l.pattern && "built" in l.pattern && l.pattern.built && "notes" in l.pattern.built) registerBuiltBass(l.preset, l.pattern.built);
  return isBassPreset(l.preset) ? bassPreset(l.preset).base.samples?.map((x) => x.id) ?? [] : [];
}

/** What a rendered pass depends on: a changed sound, key or tempo needs a new render. */
export const passSignature = (l: LibLoop, track: { key: string; scale: Scale; bpm: number }) =>
  JSON.stringify([l.level ?? null, l.preset, l.macros, l.pattern, l.key, l.scale, track.key, track.scale, Math.round(track.bpm * 100)]);

// ── Parsing (saved docs) ─────────────────────────────────────────────────────────────────────────

const LANE_TYPES: LaneType[] = ["kick", "clap", "hats", "perc", "bass", "chords", "pads", "lead", "vocals", "fx", "texture"];

/** A stored block sound we can trust, or null: known preset and type, macros clamped, notes on the
 *  grid inside the pass, a real key. Its old lane always follows from its type. */
export function parseLibLoop(v: unknown): LibLoop | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.source !== "lib" || typeof o.id !== "string" || !o.id || o.id.length > 40) return null;
  const drum = isDrumSoundId(o.preset), melody = isMelodyPreset(o.preset), fx = isFxPreset(o.preset);
  if (!drum && !melody && !fx && !isBassPreset(o.preset)) return null;
  if (typeof o.type !== "string" || !LANE_TYPES.includes(o.type as LaneType)) return null;
  const pat = (o.pattern ?? {}) as Record<string, unknown>;
  if (melody) return parseMelodyLoop(o, pat);
  if (fx) return parseFxLoop(o, pat);
  // Phase 7 slice 2: a drum row may repeat over 8 or 16 bars (what played in Make, W6), and so may a bass (22 Dec).
  const bars = DRUM_BARS.find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, MAX_DRUM_NOTES) : null;
  if (!bars || !notes || (o.bars !== undefined && o.bars !== bars)) return null;
  if (typeof o.key !== "string" || pitchClass(o.key) === null || (o.scale !== "major" && o.scale !== "minor")) return null;
  if (typeof o.bpm !== "number" || !Number.isFinite(o.bpm) || o.bpm < 40 || o.bpm > 220) return null;
  const type = o.type as LaneType;
  if (drum) {
    const preset = o.preset as DrumSoundId, built = parseBuilt(pat.built);
    if (isBuiltId(preset) && !built) return null;
    return {
      id: o.id, source: "lib", name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 60) : drumSoundName(preset),
      bars, type, lane: legacyTrack(type), libId: typeof o.libId === "string" && o.libId.length <= 40 ? o.libId : null,
      preset, macros: clampDrumMacros(preset, (o.macros ?? {}) as Record<string, unknown>), pattern: { bars, notes, ...(built ? { built } : {}) },
      key: o.key.trim(), scale: o.scale, bpm: o.bpm, ...levelOf(o.level),
    };
  }
  const preset = o.preset as MakePresetId, bassBuilt = parseBuiltBass(pat.built);
  if (isBuiltBass(preset) && !bassBuilt) return null;
  return {
    id: o.id, source: "lib", name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 60) : bassPreset(preset).name,
    bars, type, lane: legacyTrack(type), libId: typeof o.libId === "string" && o.libId.length <= 40 ? o.libId : null,
    preset, macros: clampMacros(preset, (o.macros ?? {}) as Partial<Macros>), pattern: { bars, notes, ...(bassBuilt ? { built: bassBuilt } : {}) },
    key: o.key.trim(), scale: o.scale, bpm: o.bpm, ...levelOf(o.level),
  };
}

/** A stored melody block sound (slice 2): a known melody preset, knobs clamped, notes on the grid of a 1–16-bar pass. */
function parseMelodyLoop(o: Record<string, unknown>, pat: Record<string, unknown>): MelodyLoop | null {
  const bars = MELODY_BARS.find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, MAX_MELODY_NOTES) : null;
  if (!bars || !notes || (o.bars !== undefined && o.bars !== bars)) return null;
  if (typeof o.key !== "string" || pitchClass(o.key) === null || (o.scale !== "major" && o.scale !== "minor")) return null;
  if (typeof o.bpm !== "number" || !Number.isFinite(o.bpm) || o.bpm < 40 || o.bpm > 220) return null;
  const preset = o.preset as MelodyPresetId, type = o.type as LaneType, built = parsePoly(pat.built);
  if (isBuiltPoly(preset) && !built) return null;
  if (built) registerSavedPoly(preset, built);
  return {
    id: o.id as string, source: "lib", name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 60) : melodyPreset(preset).name,
    bars, type, lane: legacyTrack(type), libId: typeof o.libId === "string" && o.libId.length <= 40 ? o.libId : null,
    preset, macros: clampPolyMacros(preset, (o.macros ?? {}) as Record<string, unknown>), pattern: { bars, notes, ...(chordsOf(pat.chords, bars)), ...(built ? { built } : {}) },
    key: o.key.trim(), scale: o.scale, bpm: o.bpm, ...levelOf(o.level),
  };
}
const chordsOf = (v: unknown, bars: number) => { const c = parseChordMarks(v, bars); return c ? { chords: c } : {}; };

/** A stored FX block sound (slice 3): a known FX preset, knobs clamped, one event on a 1–8-bar pass. */
function parseFxLoop(o: Record<string, unknown>, pat: Record<string, unknown>): FxLoop | null {
  const bars = ([1, 2, 4, 8] as const).find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, 4) : null;
  if (!bars || !notes || (o.bars !== undefined && o.bars !== bars)) return null;
  if (typeof o.key !== "string" || pitchClass(o.key) === null || (o.scale !== "major" && o.scale !== "minor")) return null;
  if (typeof o.bpm !== "number" || !Number.isFinite(o.bpm) || o.bpm < 40 || o.bpm > 220) return null;
  const preset = o.preset as FxPresetId, type = o.type as LaneType, built = parseFxRecipe(pat.built);
  if (isBuiltFx(preset) && !built) return null;
  if (built) registerFx(built, preset);
  return {
    id: o.id as string, source: "lib", name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 60) : fxPreset(preset).name,
    bars, type, lane: legacyTrack(type), libId: typeof o.libId === "string" && o.libId.length <= 40 ? o.libId : null,
    preset, macros: clampFxMacros(preset, (o.macros ?? {}) as Record<string, unknown>), pattern: { bars, notes, ...(built ? { built } : {}) },
    key: o.key.trim(), scale: o.scale, bpm: o.bpm, ...levelOf(o.level),
  };
}
