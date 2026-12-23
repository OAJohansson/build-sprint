// Make's off-main-thread jobs (S3, L157, L161): what make.worker.ts runs. Read the looped part
// (pattern, features and its level, then zero the copy it was given), render "Mine" over the loop
// at the original's level and in its timing, and "Suggest settings" (analysis by synthesis, ~50
// renders). Pure, so it is unit tested here (jobs.test.ts) and the worker is only a mailbox.
// Only numbers leave a read: the audio copy is zeroed before it returns (L143).
import type { Scale } from "@/lib/synths/theory";
import { readPart, suggestFor, type PartReading } from "./from-part";
import { activeBars, barLevelsDb, gateNotes } from "./gate";
import { abGain, gainToLevel, kBlocks, lufs, rmsDb } from "./level";
import type { Suggestion } from "./match";
import { notesForLoop } from "./pattern";
import { bassPreset, isBuiltBass, synthParams, type Macros, type MakePresetId } from "./presets";
import { renderBass, secondsPer16th, type MakeNote } from "./render";
import { builtBassId, registerBuiltBass, type BuiltBass } from "./built-bass";
import { fxFromSong, type FxRecipe } from "./built-fx";
import { registerFx } from "./fx-synth";
import { buildNotes } from "./built-note";
import { buildPoly, type PolyRecipe } from "./built-poly";
import { heardFrames, loopDistance, loopMiss, loopScore } from "./heard";
import { MAKE_ROWS, PART_ROWS, type PartHeard, drumsCloseness, drumsFromReading, rowCloseness, splitOpenHats, suggestDrumRow, drumsReport, measureRows, renderDrumsMine, type DrumSuggestion, type DrumsCloseness, type DrumsReading, type DrumsReport, type MakeRow, type RowSound, type RowTarget } from "./drums-make";
import { altStep, clampDrumMacros, renderDrumHits, type DrumMacros, type DrumSoundId } from "./drum-synth";
import { buildHit, hitLevels, heardDistance, originalLevels, to441, type BuiltHit } from "./built-hit";
import { builtIdFor, registerBuilt } from "./built";
import { classifyHats } from "./hats-split";
import { getKitSample, setKitSample, type KitSample } from "./kit-samples";
import { quantise, readDrumPart, readDrums, type DrumHit, type DrumRow } from "./drums-read";
import { readNotes, type NotesReading } from "./notes-read";
import { readNotesBP } from "./notes-bp";
import { MELODY_READER } from "./melody-reader";
import { CHORD_TOP, chordToneShare, tooLowForLead } from "./lead-mine";
import { chordPcs } from "./chords-mine";
import { chordNotes, chordsFromNotes, chordsMelodyReading, harmonyOf, leadLine, readChords, type ChordsReader, type ChordsReading } from "./chords-read";
import { decimate, toMono } from "./dsp";
import type { GraphModel } from "@tensorflow/tfjs";
import type { MelNote } from "./melody-make";
import { measureMelody, melodyFromReading, melodyRowCloseness, renderMelodyMine, suggestMelody, withVels, type MelodyReading, type MelodyRowSound, type MelodySuggestion, type MelodyTarget } from "./melody-make";
import { MELODY_ROWS, POLY_KINDS, ROW_DEFAULT, builtPolyId, presetId, registerPoly, type MelodyPresetId, type MelodyRow, type PolyMacros, type StaticKind } from "./poly-synth";
import { measureFx, renderFxMine, type FxMeasure, type FxRowSound } from "./fx-make";
import type { FxPlan, FxRow } from "./fx-synth";

/** Phase 7: decoded recordings a job's sampled sounds play from, by id; the worker keeps them for later jobs. */
type WithSamples = { kit?: Record<string, KitSample> };

export type MakeRequest = (
  | { type: "read"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; key: string; scale: Scale }
  | { type: "render"; id: number; reading: PartReading; active?: boolean[] | null; preset: MakePresetId; macros: Macros; bpm: number; rate: number; levelDb: number; lufs?: number | null; samples: number; /** A built bass's recipe, and how the original sounds moment by moment (heard.ts), to score Mine against. */ built?: BuiltBass | null; heard?: Float32Array[] | null }
  | { type: "suggest"; id: number; reading: PartReading; preset: MakePresetId; bpm: number; start?: Partial<Macros> }
  /** 22 Dec: the bass built from the looped part (the copy is zeroed here, only numbers come back), beside the nearest of the usual sounds. */
  | { type: "bass-build"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; reading: PartReading; active?: boolean[] | null; compare: MakePresetId[] }
  // Phase 5 drums (P3, P6–P8): read the looped drum part, render Mine's three rows, Suggest per row.
  // Phase 8 (L317): with `parts` (the loop's split drum parts, each [left, right]) each row is read from its own part.
  | { type: "drums-read"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; openHats?: boolean; parts?: SplitParts; partDb?: Record<SplitPart, number> }
  /** One row's sound built from its split part: the copy is zeroed here, only numbers come back (C2). */
  | { type: "drums-build"; id: number; row: MakeRow; left: Float32Array; right: Float32Array; rate: number; hits: { t: number; step: number; vel: number }[]; candidates: DrumSoundId[] }
  | { type: "drums-render"; id: number; reading: DrumsReading; sounds: Record<MakeRow, RowSound>; levels: Record<MakeRow, number | null>; report: DrumsReport; bpm: number; rate: number; samples: number; levelDb: number; lufs: number; targets?: Record<MakeRow, RowTarget | null>; heard?: PartHeard }
  | { type: "drums-suggest"; id: number; target: RowTarget; preset: DrumSoundId; start?: DrumMacros; candidates?: DrumSoundId[] }
  // Phase 5 slice 2, melody: read the looped "other" part, render Mine's rows, Suggest per row.
  | { type: "melody-read"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; key?: { key: string; scale: Scale } }
  | { type: "melody-render"; id: number; reading: MelodyReading; sounds: Record<MelodyRow, MelodyRowSound>; targets: Record<MelodyRow, MelodyTarget | null>; bpm: number; rate: number; samples: number; levelDb: number; lufs: number; /** The built sounds' recipes, and how the original sounds moment by moment, to score Mine against. */ built?: Record<string, PolyRecipe>; heard?: Float32Array[] | null }
  /** 23 Dec: the chords' (and lead's) sound built from the looped "other" part (the copy is zeroed here, only numbers come back), beside the usual ones. */
  | { type: "melody-build"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; reading: MelodyReading; on: Record<MelodyRow, boolean>; targets: Record<MelodyRow, MelodyTarget | null> }
  | { type: "melody-suggest"; id: number; target: MelodyTarget; preset: MelodyPresetId; bpm: number; start?: PolyMacros }
  // Phase 6 spike: read the looped "other" part into chord names per bar (and a lead line) with reader A or B.
  | { type: "chords-read"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; key?: { key: string; scale: Scale }; reader: ChordsReader }
  // Phase 6 slice 4 (K7): the lead line of the looped "other" part, note by note (Basic Pitch, DSP if it can't load), measured against the read chords.
  | { type: "lead-read"; id: number; left: Float32Array; right: Float32Array; rate: number; bpm: number; key?: { key: string; scale: Scale }; chords: ChordsReading }
  // Phase 5 slice 3, FX: measure the drop (its FX-carrying parts, its loudness), render Mine's FX.
  | { type: "fx-read"; id: number; fxL: Float32Array; fxR: Float32Array; mixL: Float32Array; mixR: Float32Array; drL: Float32Array; drR: Float32Array; rate: number; bpm: number; plan: FxPlan; loopBars: number; fromBar?: number }
  | { type: "all-mix"; id: number; origL: Float32Array; origR: Float32Array; left: Float32Array; right: Float32Array; rate: number }
  | { type: "fx-render"; id: number; plan: FxPlan; sounds: Record<FxRow, FxRowSound>; built?: Record<string, FxRecipe>; rootMidi: number; bpm: number; rate: number; samples: number; mixRmsDb: number; blocksA: number[]; mixL?: Float32Array; mixR?: Float32Array }) & WithSamples;

export type MakeResponse =
  | { type: "all-mix"; id: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; rate: number; distance: number; ms: number }
  | { type: "read"; id: number; reading: PartReading | null; levelDb: number; lufs: number; active: boolean[]; ms: number }
  | { type: "render"; id: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; rate: number; gainDb: number; /** Distance from the original as heard, dB. */ distance: number | null; ms: number }
  | { type: "bass-build"; id: number; built: BuiltBass | null; heard: Float32Array[]; distance: number | null; library: { id: MakePresetId; macros: Macros; distance: number }[]; ms: number }
  | { type: "suggest"; id: number; suggestion: Suggestion; ms: number }
  | { type: "drums-read"; id: number; reading: DrumsReading; targets: Record<MakeRow, RowTarget | null>; report: DrumsReport; levelDb: number; lufs: number; ms: number;
      /** Phase 8 (L317, L318): read from the split parts, and each part's loudness (for B playing one row against A's part). */
      fromParts?: boolean; /** How each split part is heard over the loop (numbers), for the row scores and levels. */ heard?: PartHeard; partLevels?: Record<SplitPart, { levelDb: number; lufs: number }> }
  | { type: "drums-build"; id: number; row: MakeRow; built: BuiltHit | null; heard: { levels: number[][]; ms: number } | null; /** Closeness of the built sound, and of the nearest library sound as it comes. */ distance: number | null; library: { id: DrumSoundId; distance: number } | null; ms: number }
  | { type: "drums-render"; id: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; rate: number; gainDb: number; rowGainsDb: Record<MakeRow, number | null>; closeness: DrumsCloseness; /** Each row's level in Mine (mid RMS, dB). */ rowsDb: Partial<Record<MakeRow, number>>; rowCloseness: Record<MakeRow, { score: number; distance: number } | null>; ms: number }
  | { type: "drums-suggest"; id: number; suggestion: DrumSuggestion & { closer: { preset: DrumSoundId; macros: DrumMacros; distance: number } | null }; ms: number }
  | { type: "melody-read"; id: number; reading: MelodyReading; targets: Record<MelodyRow, MelodyTarget | null>; levelDb: number; lufs: number; reader: "dsp" | "basic-pitch"; ms: number }
  | { type: "chords-read"; id: number; chords: ChordsReading; lead: { from: "row" | "top-line"; notes: MelNote[] }; melody: MelodyReading; targets: Record<MelodyRow, MelodyTarget | null>; cellChroma: number[][]; levelDb: number; lufs: number; reader: ChordsReader; ms: number }
  | { type: "lead-read"; id: number; notes: MelNote[]; from: "row" | "top-line"; doubtful: boolean; why: string | null; chordTop: number; guards: { topLine: boolean; phase5: boolean; phase5Why: string | null; chordTone: boolean; chordToneShare: number; low: boolean; medianMidi: number | null; notes: number }; target: MelodyTarget | null; reader: "dsp" | "basic-pitch"; ms: number }
  | { type: "melody-render"; id: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; rate: number; gainDb: number; rowGainsDb: Record<MelodyRow, number | null>; rowsDb: Partial<Record<MelodyRow, number>>; rowCloseness: Record<MelodyRow, { score: number; distance: number } | null>; /** The whole of Mine against the original (heard.ts). */ distance?: number | null; ms: number }
  | { type: "melody-build"; id: number; built: Record<MelodyRow, PolyRecipe | null>; vels: Record<MelodyRow, number[]>; heard: Float32Array[]; distance: number | null; /** Where the built one misses, for finding out why. */ miss: ReturnType<typeof loopMiss> | null; library: { kind: StaticKind; macros: Record<MelodyRow, PolyMacros | null>; distance: number }[]; ms: number }
  | { type: "melody-suggest"; id: number; suggestion: MelodySuggestion; ms: number }
  | { type: "fx-read"; id: number; measures: Record<FxRow, FxMeasure>; /** The effects heard in the song, as numbers to build them from. */ built: Record<FxRow, FxRecipe | null>; level: { bed: { rmsDb: number; lufs: number; blocks: number[] }; noBed: { rmsDb: number; lufs: number; blocks: number[] } }; ms: number }
  | { type: "fx-render"; id: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; rate: number; partsDb: number; ms: number }
  | { type: "error"; id: number; message: string };

/**
 * A rendered pass fitted to the loop: exactly `samples` long (cut or padded with silence), and
 * turned by `shiftMs` (the original's notes sit that late against the bar line), so Mine's notes
 * land where the original's do while both loop.
 */
/** A row's level as the Studio sets it: RMS of the mid (dB). */
const midDb = (l: Float32Array, r: Float32Array) => { let e = 0; for (let i = 0; i < l.length; i++) e += ((l[i] + r[i]) / 2) ** 2; return 10 * Math.log10(e / Math.max(1, l.length) + 1e-20); };
export function fitLoop(x: Float32Array, samples: number, shiftMs: number, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(samples);
  const n = Math.min(samples, x.length);
  const k = ((Math.round((shiftMs / 1000) * rate) % samples) + samples) % samples;
  for (let i = 0; i < n; i++) out[(i + k) % samples] = x[i];
  return out;
}

/** A melody read's rows, targets and level from whichever reader's notes; then the copy is zeroed (C2). */
function finishMelodyRead(m: Extract<MakeRequest, { type: "melody-read" }>, notes: NotesReading, t0: number, reader: "dsp" | "basic-pitch" = "dsp"): { res: MakeResponse; transfer: ArrayBuffer[] } {
  const levelDb = rmsDb(m), loud = lufs(m);
  const reading = melodyFromReading(notes, m.bpm, m.left.length / m.rate);
  const targets = measureMelody(m.left, m.right, m.rate, reading);
  m.left.fill(0); m.right.fill(0); // the copy of the original is dropped here (C2, L161)
  return { res: { type: "melody-read", id: m.id, reading, targets, levelDb, lufs: loud, reader, ms: Math.round(performance.now() - t0) }, transfer: [] };
}

/**
 * Phase 6 spike: chord names and a lead line from one reader's output. A ("dsp"): the chroma reader for
 * the chords, the DSP note reader for the lead. B ("basic-pitch"): Basic Pitch's notes for both, folded
 * into names with the same templates. Then the copy is zeroed (C2): only numbers leave.
 */
function finishChordsRead(m: Extract<MakeRequest, { type: "chords-read" }>, t0: number, notes: NotesReading): { res: MakeResponse; transfer: ArrayBuffer[] } {
  const levelDb = rmsDb(m), loud = lufs(m), loopS = m.left.length / m.rate;
  const chords = m.reader === "basic-pitch" ? chordsFromNotes(notes.notes, m.bpm, loopS, m.key, "basic-pitch", notes.tuningCents) : readChords(m.left, m.right, m.rate, m.bpm, m.key);
  const lead = leadLine(melodyFromReading(notes, m.bpm, loopS));
  // Slice 1 (K8): Suggest's and closeness's targets, measured on the original at the read chords' times
  // (the Lead row only when the melody split found a line of its own, not the chords' top line).
  const targets = measureMelody(m.left, m.right, m.rate, chordsMelodyReading(chords, lead.from === "row" ? lead.notes : []));
  const cellChroma = cellChromaOf(m, chords);
  m.left.fill(0); m.right.fill(0); // the copy of the original is dropped here (C2)
  return { res: { type: "chords-read", id: m.id, chords, lead, melody: chordsMelodyReading(chords, lead.notes), targets, cellChroma, levelDb, lufs: loud, reader: m.reader, ms: Math.round(performance.now() - t0) }, transfer: [] };
}

/**
 * K7: the lead from a note reading: the melody split's Lead row when it finds one (its own doubtful
 * verdict), else the top line of the notes (doubtful: probably the chords' tops, not a line of its own);
 * one note per 16th (the highest), measured against the original for Suggest and closeness; then the
 * copy is zeroed (C2).
 */
function finishLeadRead(m: Extract<MakeRequest, { type: "lead-read" }>, t0: number, notes: NotesReading, reader: "dsp" | "basic-pitch"): { res: MakeResponse; transfer: ArrayBuffer[] } {
  const loopS = m.left.length / m.rate;
  const mel = melodyFromReading(notes, m.bpm, loopS), line = leadLine(mel);
  // shortcut: one note per 16th, the highest (the lead is the top line); stab tones on 16ths the lead leaves free stay in (the spike's 63–75 % wrong), fixed by hand on the grid; a smarter filter needs real labels.
  const byStep = new Map<number, MelNote>();
  for (const n of line.notes) { const k = Math.round(n.step + n.off); const o = byStep.get(k); if (!o || n.midi > o.midi) byStep.set(k, n); }
  const mono = [...byStep.values()].sort((a, b) => a.t - b.t);
  const row = line.from === "row" ? mel.rows.lead : null;
  // LD-2 (T216): T208's extra DSP read is gone. It never fired on Lost (no DSP Lead row there) and it is a
  // second reader's verdict on the same separation, the likeliest source of a riff flipping off between reloads.
  // L-2 (T212, T213): the second guard, on its own: a "lead" that is mostly the chords' own notes (tones of the
  // read chord, struck together with another tone of it, above or below) is off; so is a line that sits under C3.
  // Lost 69–76 needs it: neither reader's split finds a Lead row there, so Phase 5's verdict never runs, and
  // Basic Pitch's line there is the stab's bottom G2.
  const topShare = chordToneShare(mono, notes.notes, m.chords, chordPcs);
  const chordTop = mono.length >= CHORD_TOP.minNotes && topShare >= CHORD_TOP.share;
  const low = !chordTop && tooLowForLead(mono);
  // LD-2 (T216): a top line alone no longer switches the lead off. On a riff the top line IS the line, and
  // whether the split finds it as a row of its own changed with the separation (a riff with pad leaking in
  // went from "row" to "top-line"); the chord-tone and low-line guards decide (Lost stays off: 83 %).
  const doubtful = !!row?.doubtful || chordTop || low;
  // LD-2: every guard, so a live check shows which one switched a line off.
  const v = mono.map((n) => n.midi).sort((x, y) => x - y);
  const guards = { topLine: line.from === "top-line", phase5: !!row?.doubtful, phase5Why: row?.doubtful ? row.why : null, chordTone: chordTop, chordToneShare: Math.round(topShare * 100) / 100, low, medianMidi: v.length ? v[v.length >> 1] : null, notes: mono.length };
  const why = row?.doubtful ? row.why
    : chordTop ? `Mostly the chords' own notes (${Math.round(topShare * 100)} % of them), off in Mine` : low ? "Too low for a lead: mostly under C3, where the chords and bass are, off in Mine" : null;
  const d: MelodyReading = { rows: { chords: { notes: chordNotes(m.chords), doubtful: false, why: null, note: null }, lead: { notes: mono, doubtful, why, note: null } }, steps: m.chords.steps, bars: m.chords.bars, lead: mono.length > 0, chords: true, tuningCents: notes.tuningCents };
  const target = mono.length ? measureMelody(m.left, m.right, m.rate, d).lead : null;
  m.left.fill(0); m.right.fill(0); // the copy of the original is dropped here (C2)
  return { res: { type: "lead-read", id: m.id, notes: mono, from: line.from, doubtful, why, chordTop: Math.round(topShare * 100) / 100, guards, target, reader, ms: Math.round(performance.now() - t0) }, transfer: [] };
}

/**
 * CS1-1: how much of each pitch class the part plays in each chord cell (12 numbers per cell, the
 * reader's own per-16th chroma summed over the cell), so the chords closeness can follow Mine's chord
 * names. Numbers only (C2); the mono and decimated copies are zeroed here.
 */
function cellChromaOf(m: { left: Float32Array; right: Float32Array; rate: number; bpm: number }, c: ChordsReading): number[][] {
  const mono = toMono(m.left, m.right), dec = Math.max(1, Math.round(m.rate / 11025)), x = decimate(mono, dec);
  if (x.length < (m.rate / dec) * 0.5 || !c.cells.length) { x.fill(0); mono.fill(0); return c.cells.map(() => new Array(12).fill(0)); }
  const h = harmonyOf(x, m.rate / dec, m.bpm);
  x.fill(0); if (mono !== m.left) mono.fill(0);
  return c.cells.map((cell) => {
    const out = new Array(12).fill(0);
    for (let s = cell.startStep; s < cell.startStep + cell.steps && s < h.chroma.length; s++) for (let k = 0; k < 12; k++) out[k] += h.chroma[s][k];
    return out.map((v) => Math.round(v * 1000) / 1000);
  });
}

/**
 * The worker's entry: as runMakeJob, but Basic Pitch reads (a melody read when MELODY_READER says so, a
 * chords read with reader B) are async: the model is fetched once, on the first such read, and passed
 * in loaded (BP-1). A chords read with B that can't run returns an error, never DSP numbers under B's
 * name; a melody read falls back to the DSP reader so Melody still works.
 */
export async function runMakeJobAsync(m: MakeRequest, loadModel: () => Promise<GraphModel>): Promise<{ res: MakeResponse; transfer: ArrayBuffer[] }> {
  const t0 = performance.now();
  if (m.type === "lead-read") {
    // K7: Basic Pitch for the lead (the spike: 66.7 % found on Mason as DSP, 93.8 % vs 12.5 % on Dubspinna's line); DSP if the model can't load.
    let notes: NotesReading, reader: "dsp" | "basic-pitch" = "basic-pitch";
    try { notes = await readNotesBP(m.left, m.right, m.rate, m.bpm, await loadModel(), m.key, 0); } catch (e) {
      console.warn("[make] Basic Pitch failed for the lead, reading with the DSP reader", e);
      try { notes = readNotes(m.left, m.right, m.rate, m.bpm, m.key, 0); reader = "dsp"; } catch (e2) {
        m.left.fill(0); m.right.fill(0);
        return { res: { type: "error", id: m.id, message: e2 instanceof Error ? e2.message : String(e2) }, transfer: [] };
      }
    }
    return finishLeadRead(m, t0, notes, reader);
  }
  if (m.type === "chords-read" && m.reader === "basic-pitch") {
    try {
      return finishChordsRead(m, t0, await readNotesBP(m.left, m.right, m.rate, m.bpm, await loadModel(), m.key, 0));
    } catch (e) {
      m.left.fill(0); m.right.fill(0);
      return { res: { type: "error", id: m.id, message: `Basic Pitch failed: ${e instanceof Error ? e.message : String(e)}` }, transfer: [] };
    }
  }
  if (m.type !== "melody-read" || MELODY_READER !== "basic-pitch") return runMakeJob(m);
  try {
    return finishMelodyRead(m, await readNotesBP(m.left, m.right, m.rate, m.bpm, await loadModel(), m.key, 0), t0, "basic-pitch");
  } catch (e) {
    console.warn("[make] Basic Pitch failed, reading with the DSP reader", e);
    try { return finishMelodyRead(m, readNotes(m.left, m.right, m.rate, m.bpm, m.key, 0), t0); } catch (e2) {
      m.left.fill(0); m.right.fill(0);
      return { res: { type: "error", id: m.id, message: e2 instanceof Error ? e2.message : String(e2) }, transfer: [] };
    }
  }
}

export function runMakeJob(m: MakeRequest): { res: MakeResponse; transfer: ArrayBuffer[] } {
  const t0 = performance.now();
  // Phase 7: keep the recordings this job brought (the page sends each one once per worker).
  if (m.kit) for (const [id, x] of Object.entries(m.kit)) setKitSample(id, x.data, x.rate);
  const ms = () => Math.round(performance.now() - t0);
  try {
    if (m.type === "read") {
      const levelDb = rmsDb(m), loud = lufs(m);
      const reading = readPart(m.left, m.right, m.rate, m.bpm, m.key, m.scale);
      const active = activeBars(barLevelsDb(m.left, m.right, m.rate, m.bpm)); // S3-N2
      m.left.fill(0); m.right.fill(0); // the copy of the original is dropped here (L161)
      return { res: { type: "read", id: m.id, reading, levelDb, lufs: loud, active, ms: ms() }, transfer: [] };
    }
    if (m.type === "render") {
      // Mine plays only in the bars the original plays in (S3-N2).
      if (m.built) registerBuiltBass(m.preset, m.built);
      const r = renderBass(gateNotes(notesForLoop(m.reading.pattern, m.reading.loopSteps, isBuiltBass(m.preset)), m.active), synthParams(m.preset, m.macros), { bpm: m.bpm, steps: m.reading.loopSteps, rate: m.rate });
      const shift = m.reading.pattern.offsetMs;
      const left = fitLoop(r.left, m.samples, shift, m.rate), right = fitLoop(r.right, m.samples, shift, m.rate);
      const g = abGain({ rmsDb: m.levelDb, lufs: m.lufs }, { left, right, rate: m.rate });
      for (let i = 0; i < m.samples; i++) { left[i] *= g.gain; right[i] *= g.gain; }
      const distance = m.heard ? Math.round(loopDistance(m.heard, heardFrames(left, right, m.rate)) * 100) / 100 : null;
      return { res: { type: "render", id: m.id, left, right, rate: m.rate, gainDb: g.db, distance, ms: ms() }, transfer: [left.buffer, right.buffer] };
    }
    if (m.type === "bass-build") {
      const heard = heardFrames(m.left, m.right, m.rate), x = to441(toMono(m.left, m.right), m.rate), samples = m.left.length;
      m.left.fill(0); m.right.fill(0); // C2: the copy is dropped here
      const sps = secondsPer16th(m.bpm), shift = m.reading.pattern.offsetMs, pat = m.reading.pattern;
      const at = (notes: MakeNote[]) => gateNotes(notes, m.active).map((n) => ({ t: n.step * sps + shift / 1000, midi: n.midi, durS: n.dur * sps, vel: n.vel }));
      const full = notesForLoop({ bars: pat.bars, notes: m.reading.full ?? pat.notes }, m.reading.loopSteps, true);
      const sound = buildNotes(x, at(full));
      const built: BuiltBass | null = sound ? { ...sound, pump: m.reading.pump ?? null } : null;
      x.fill(0);
      const play = (preset: MakePresetId, macros: Macros) => {
        const r = renderBass(gateNotes(notesForLoop(pat, m.reading.loopSteps, isBuiltBass(preset)), m.active), synthParams(preset, macros), { bpm: m.bpm, steps: m.reading.loopSteps, rate: m.rate });
        return Math.round(loopDistance(heard, heardFrames(fitLoop(r.left, samples, shift, m.rate), fitLoop(r.right, samples, shift, m.rate), m.rate)) * 100) / 100;
      };
      let distance: number | null = null;
      if (built) { const id = builtBassId(built); registerBuiltBass(id, built); distance = play(id, bassPreset(id).macros); }
      const library = m.compare.map((id) => { const macros = suggestFor(m.reading, id, m.bpm).macros; return { id, macros, distance: play(id, macros) }; }).sort((a, b) => a.distance - b.distance);
      return { res: { type: "bass-build", id: m.id, built, heard, distance, library, ms: ms() }, transfer: [] };
    }
    if (m.type === "drums-read" && m.parts) {
      const res = readFromParts(m, m.parts, m.partDb);
      m.left.fill(0); m.right.fill(0);
      for (const p of SPLIT_PARTS) m.parts[p].forEach((a) => a.fill(0)); // C2: the copies are dropped here
      return { res: { ...res, id: m.id, ms: ms() }, transfer: [] };
    }
    if (m.type === "drums-read") {
      const levelDb = rmsDb(m), loud = lufs(m);
      // Phase 7 slice 2 (L268): the hats that ring open move to Open hat (measured on the same in-memory copy).
      const base = drumsFromReading(readDrums(m.left, m.right, m.rate, m.bpm, 0), m.bpm);
      const reading = splitOpenHats(base, classifyHats(toMono(m.left, m.right), m.rate, base.rows.hat.hits.map((h) => h.t)), m.openHats ?? true);
      const targets = measureRows(m.left, m.right, m.rate, reading);
      const report = drumsReport(m.left, m.right, m.rate, m.bpm);
      m.left.fill(0); m.right.fill(0); // the copy of the original is dropped here (C2, L161)
      return { res: { type: "drums-read", id: m.id, reading, targets, report, levelDb, lufs: loud, ms: ms() }, transfer: [] };
    }
    if (m.type === "drums-build") {
      const x = to441(toMono(m.left, m.right), m.rate);
      // The row's main sound: its strong hits (ghost notes and other drums in the same part are softer).
      const strong = m.hits.filter((h) => h.vel >= 0.5), use = strong.length >= 4 ? strong : m.hits;
      const starts = use.map((h) => Math.round(h.t * 44100));
      const pitched = m.row === "kick" || m.row === "clap" || m.row === "perc";
      const built = buildHit(x, starts, { pitched, alt: use.map((h) => altStep(h.step)) });
      const heard = built ? { levels: originalLevels(x, starts), ms: built.main.ms } : null;
      x.fill(0);
      // The nearest few library sounds by one hit, then every one of them (and the built one) playing this row's hits over
      // the whole loop: a sound whose hit is near can still ring into the gaps (the independent check, 23 Dec).
      const loop = heardFrames(m.left, m.right, m.rate), lenS = m.left.length / m.rate, times = m.hits.map((h) => ({ t: h.t, vel: h.vel, alt: altStep(h.step) }));
      m.left.fill(0); m.right.fill(0); // C2: the copy is dropped here
      const over = (id: DrumSoundId) => { const y = renderDrumHits(id, clampDrumMacros(id, undefined), times, { lenS, rate: m.rate, wrap: true }); return Math.round(loopDistance(loop, heardFrames(y.left, y.right, m.rate)) * 100) / 100; };
      const dist = (y: Float32Array) => heardDistance(heard!.levels, hitLevels(y), heard!.ms);
      const near = heard ? m.candidates.map((id) => ({ id, s: getKitSample(id) })).filter((c) => c.s).map((c) => ({ id: c.id, d: dist(c.s!.data) })).sort((a, b) => a.d - b.d).slice(0, 6) : [];
      const library = near.map((c) => ({ id: c.id, distance: over(c.id) })).sort((a, b) => a.distance - b.distance)[0] ?? null;
      let distance: number | null = null;
      if (built) { const id = builtIdFor(m.row, built); registerBuilt(id, built); distance = over(id); }
      return { res: { type: "drums-build", id: m.id, row: m.row, built, heard, distance, library, ms: ms() }, transfer: [] };
    }
    if (m.type === "drums-render") {
      const r = renderDrumsMine(m.reading, m.sounds, m.levels, m.bpm, m.rate, m.heard);
      const left = fitLoop(r.left, m.samples, m.reading.gridMs, m.rate), right = fitLoop(r.right, m.samples, m.reading.gridMs, m.rate);
      // D-F5: drums match the original's perceived loudness (LUFS) outright. The bass's 0.9 dB leash to
      // the RMS match (abGain) left bright, short drum sets up to 2.4 LU off. RMS only when LUFS can't read.
      const g = m.lufs > -70 ? gainToLevel(m.lufs, { left, right, rate: m.rate }, "lufs") : gainToLevel(m.levelDb, { left, right, rate: m.rate });
      for (let i = 0; i < m.samples; i++) { left[i] *= g.gain; right[i] *= g.gain; }
      const closeness = drumsCloseness(m.report, drumsReport(left, right, m.rate, m.bpm));
      const far = new Map<keyof PartHeard, number>(), partFar = (p: keyof PartHeard) => {
        if (!far.has(p)) {
          const sum = { left: new Float32Array(r.left.length), right: new Float32Array(r.left.length) };
          for (const x of PART_ROWS[p]) { const y = r.rows[x]; if (y) for (let i = 0; i < y.left.length; i++) { sum.left[i] += y.left[i]; sum.right[i] += y.right[i]; } }
          far.set(p, Math.round(loopDistance(m.heard![p].frames, heardFrames(fitLoop(sum.left, m.samples, m.reading.gridMs, m.rate), fitLoop(sum.right, m.samples, m.reading.gridMs, m.rate), m.rate)) * 100) / 100);
        }
        return far.get(p)!;
      };
      const rowsDb = Object.fromEntries(Object.entries(r.rows).map(([k, x]) => [k, midDb(x.left, x.right) + g.db]));
      // U1: each row's own closeness, on Suggest's measure (one hit rendered per row).
      const rowClose = Object.fromEntries(MAKE_ROWS.map((row) => {
        const t = m.targets?.[row], part = m.heard && (Object.keys(PART_ROWS) as (keyof PartHeard)[]).find((p) => PART_ROWS[p].includes(row));
        // 23 Dec: against the whole split part over the whole loop, so a missing or doubled hit counts (one hit alone gave a row with half its claps 78).
        if (t && part && r.rows[row]) { const d = partFar(part); return [row, { score: loopScore(d), distance: d }]; }
        return [row, t ? rowCloseness(t, m.sounds[row].preset, m.sounds[row].macros) : null];
      })) as Record<MakeRow, { score: number; distance: number } | null>;
      return { res: { type: "drums-render", id: m.id, left, right, rate: m.rate, gainDb: g.db, rowGainsDb: r.gains, rowsDb, closeness, rowCloseness: rowClose, ms: ms() }, transfer: [left.buffer, right.buffer] };
    }
    if (m.type === "melody-read") return finishMelodyRead(m, readNotes(m.left, m.right, m.rate, m.bpm, m.key, 0), t0);
    // Without the model (unit tests): the DSP note reader.
    if (m.type === "lead-read") return finishLeadRead(m, t0, readNotes(m.left, m.right, m.rate, m.bpm, m.key, 0), "dsp");
    if (m.type === "chords-read") {
      if (m.reader !== "dsp") throw new Error("Basic Pitch reads in the worker only (runMakeJobAsync)");
      return finishChordsRead(m, t0, readNotes(m.left, m.right, m.rate, m.bpm, m.key, 0));
    }
    if (m.type === "all-mix") {
      const orig = { left: m.origL, right: m.origR, rate: m.rate }, heard = heardFrames(m.origL, m.origR, m.rate), loud = lufs(orig);
      m.origL.fill(0); m.origR.fill(0); // C2: the copy is dropped here
      const left = m.left as Float32Array<ArrayBuffer>, right = m.right as Float32Array<ArrayBuffer>;
      if (loud > -70) { const g = gainToLevel(loud, { left, right, rate: m.rate }, "lufs").gain; for (let i = 0; i < left.length; i++) { left[i] *= g; right[i] *= g; } }
      const distance = Math.round(loopDistance(heard, heardFrames(left, right, m.rate)) * 100) / 100;
      return { res: { type: "all-mix", id: m.id, left, right, rate: m.rate, distance, ms: ms() }, transfer: [left.buffer, right.buffer] };
    }
    if (m.type === "melody-build") {
      const heard = heardFrames(m.left, m.right, m.rate), samples = m.left.length, x = to441(toMono(m.left, m.right), m.rate);
      let mid = 0, sd = 0;
      for (let i = 0; i < samples; i++) { mid += (m.left[i] + m.right[i]) ** 2; sd += (m.left[i] - m.right[i]) ** 2; }
      m.left.fill(0); m.right.fill(0); // C2: the copy is dropped here
      const rows = MELODY_ROWS.filter((r) => m.on[r] && m.reading.rows[r].notes.length), all = rows.flatMap((r) => m.reading.rows[r].notes.map((n) => ({ t: n.t, dur: n.dur, midi: n.midi, vel: n.vel, row: rows.indexOf(r) })));
      const got = all.length ? buildPoly(x, Math.sqrt(sd / (mid || 1)), all, m.reading.tuningCents, m.bpm) : null;
      x.fill(0);
      const built = { chords: null, lead: null } as Record<MelodyRow, PolyRecipe | null>, vels = { chords: [], lead: [] } as Record<MelodyRow, number[]>;
      rows.forEach((r, k) => { built[r] = got?.recipes[k] ?? null; vels[r] = got ? got.vels.filter((_, i) => all[i].row === k) : []; });
      let miss: ReturnType<typeof loopMiss> | null = null;
      const play = (d: MelodyReading, snd: (r: MelodyRow) => { preset: MelodyPresetId; macros: PolyMacros }) => {
        const q = renderMelodyMine(d, { chords: { ...snd("chords"), on: rows.includes("chords") }, lead: { ...snd("lead"), on: rows.includes("lead") } }, m.targets, m.bpm, m.rate, samples);
        const f = heardFrames(q.left, q.right, m.rate);
        miss ??= loopMiss(heard, f, Math.max(1, Math.round((samples / m.rate / (60 / m.bpm)) * 8)));
        return Math.round(loopDistance(heard, f) * 100) / 100;
      };
      let distance: number | null = null;
      if (rows.length && rows.every((r) => built[r])) {
        for (const r of rows) registerPoly(builtPolyId(r, built[r]!), built[r]!);
        distance = play(withVels(m.reading, vels), (r) => (built[r] ? { preset: builtPolyId(r, built[r]!), macros: {} } : { preset: presetId(r, ROW_DEFAULT[r]), macros: {} }));
      }
      // The four usual sounds, each with its knobs where Suggest puts them.
      const library = rows.length ? POLY_KINDS.map((kind) => {
        const macros = Object.fromEntries(MELODY_ROWS.map((r) => [r, rows.includes(r) && m.targets[r] ? suggestMelody(m.targets[r]!, presetId(r, kind), m.bpm).macros : null])) as Record<MelodyRow, PolyMacros | null>;
        return { kind, macros, distance: play(m.reading, (r) => ({ preset: presetId(r, kind), macros: macros[r] ?? {} })) };
      }).sort((a, b) => a.distance - b.distance) : [];
      return { res: { type: "melody-build", id: m.id, built, vels, heard, distance, miss, library, ms: ms() }, transfer: [] };
    }
    if (m.type === "melody-render") {
      for (const [id, r] of Object.entries(m.built ?? {})) registerPoly(id, r);
      const r = renderMelodyMine(m.reading, m.sounds, m.targets, m.bpm, m.rate, m.samples);
      const left = r.left as Float32Array<ArrayBuffer>, right = r.right as Float32Array<ArrayBuffer>;
      // As drums (D-F5): the original's perceived loudness, outright.
      const g = m.lufs > -70 ? gainToLevel(m.lufs, { left, right, rate: m.rate }, "lufs") : gainToLevel(m.levelDb, { left, right, rate: m.rate });
      for (let i = 0; i < m.samples; i++) { left[i] *= g.gain; right[i] *= g.gain; }
      const rowClose = Object.fromEntries((["chords", "lead"] as MelodyRow[]).map((row) => {
        const t = m.targets[row];
        return [row, t && m.reading.rows[row].notes.length ? melodyRowCloseness(t, m.sounds[row].preset, m.sounds[row].macros, m.bpm) : null];
      })) as Record<MelodyRow, { score: number; distance: number } | null>;
      return { res: { type: "melody-render", id: m.id, left, right, rate: m.rate, gainDb: g.db, rowGainsDb: r.gains, rowsDb: Object.fromEntries(Object.entries(r.rowsDb).map(([k, v]) => [k, v + g.db])), rowCloseness: rowClose, distance: m.heard ? Math.round(loopDistance(m.heard, heardFrames(left, right, m.rate)) * 100) / 100 : null, ms: ms() }, transfer: [left.buffer, right.buffer] };
    }
    if (m.type === "fx-read") {
      const measures = measureFx(m.fxL, m.fxR, m.rate, m.bpm, m.plan, m.loopBars, m.fromBar ?? 1);
      const n = m.mixL.length, bl = new Float32Array(n), br = new Float32Array(n);
      for (let i = 0; i < n; i++) { bl[i] = m.mixL[i] + m.drL[i]; br[i] = m.mixR[i] + m.drR[i]; }
      // Numbers only: the level, the loudness, and its 400 ms block energies (for B's loudness with FX on top).
      const lv = (l: Float32Array, r: Float32Array) => ({ rmsDb: Math.round(rmsDb({ left: l, right: r, rate: m.rate }) * 100) / 100, lufs: Math.round(lufs({ left: l, right: r, rate: m.rate }) * 100) / 100, blocks: kBlocks({ left: l, right: r, rate: m.rate }) });
      const level = { bed: lv(bl, br), noBed: lv(m.mixL, m.mixR) };
      // An effect heard where a row sits (its noise, under the chords) is built from its numbers.
      const barS = 16 * secondsPer16th(m.bpm), loopS = Math.min(m.loopBars * barS, m.fxL.length / m.rate);
      const built = Object.fromEntries((["impact", "down", "riser"] as FxRow[]).map((row) => {
        const p = m.plan[row], at = row === "riser" ? Math.min(loopS, (p.atBar + p.bars) * barS) : p.atBar * barS;
        return [row, fxFromSong(m.fxL, m.fxR, m.rate, row, at, barS, loopS, level.bed.rmsDb)];
      })) as Record<FxRow, FxRecipe | null>;
      // One sound can't be both the hit and the fall: a hit that is heard takes it.
      if (built.impact && built.down) built.down = null;
      for (const x of [m.fxL, m.fxR, m.mixL, m.mixR, m.drL, m.drR, bl, br]) x.fill(0); // the copies of the original are dropped here (C2)
      return { res: { type: "fx-read", id: m.id, measures, built, level, ms: ms() }, transfer: [] };
    }
    if (m.type === "fx-render") {
      for (const [id, r] of Object.entries(m.built ?? {})) registerFx(r, id);
      const r = renderFxMine(m.plan, m.sounds, { rootMidi: m.rootMidi, bpm: m.bpm, rate: m.rate, samples: m.samples, mixRmsDb: m.mixRmsDb, blocksA: m.blocksA, mix: m.mixL && m.mixR ? { left: m.mixL, right: m.mixR } : undefined });
      m.mixL?.fill(0); m.mixR?.fill(0); // the copy of the parts heard under B is dropped here (C2)
      const left = r.left as Float32Array<ArrayBuffer>, right = r.right as Float32Array<ArrayBuffer>;
      return { res: { type: "fx-render", id: m.id, left, right, rate: m.rate, partsDb: r.partsDb, ms: ms() }, transfer: [left.buffer, right.buffer] };
    }
    if (m.type === "melody-suggest") return { res: { type: "melody-suggest", id: m.id, suggestion: suggestMelody(m.target, m.preset, m.bpm, { start: m.start }), ms: ms() }, transfer: [] };
    if (m.type === "drums-suggest") return { res: { type: "drums-suggest", id: m.id, suggestion: suggestDrumRow(m.target, m.preset, { start: m.start, candidates: m.candidates }), ms: ms() }, transfer: [] };
    return { res: { type: "suggest", id: m.id, suggestion: suggestFor(m.reading, m.preset, m.bpm, m.start), ms: ms() }, transfer: [] };
  } catch (e) {
    return { res: { type: "error", id: m.id, message: e instanceof Error ? e.message : String(e) }, transfer: [] };
  }
}

// ── Phase 8 (L317): Make's drum rows read from the split drum parts ────────────────────────────────

export const SPLIT_PARTS = ["kick", "claps", "hats"] as const;
export type SplitPart = (typeof SPLIT_PARTS)[number];
export type SplitParts = Record<SplitPart, Float32Array[]>;
/** Which reader row each split part feeds. */
const PART_ROW: Record<SplitPart, DrumRow> = { kick: "kick", claps: "clap", hats: "hats" };
/** A part this far under the whole drums part (dB) is "near silent": its row is off in Mine. */
export const PART_SILENT_DB = -45; // the same "silent" as the Listen sub-lane (lanes.tsx)

/**
 * Each part read on its own; every hit found in a part belongs to that part's row (the part is the
 * row, whatever the reader would have called it), one hit per 20 ms per row, its velocity against
 * the row's biggest. One grid for all rows (quantise over the merged hits), so Mine lines up.
 * "Off" (doubtful) only when the part is near silent (U8-2); the full mix's bleed rules don't apply
 * to a part that is already split from the rest. Targets are measured on each row's own part.
 */
// shortcut: each part goes through the full-mix reader (its kick/clap/hat gates) and every hit it finds is moved to the part's row; tuned on 5 Cambridge-MT loops only. Re-tune the gates per part if a clean part reads with missing hits.
function readFromParts(m: { left: Float32Array; right: Float32Array; rate: number; bpm: number; openHats?: boolean }, parts: SplitParts, partDb?: Record<SplitPart, number>) {
  const sps = 60 / m.bpm / 4, steps = Math.floor(m.left.length / m.rate / sps + 0.01);
  const hits: DrumHit[] = [];
  for (const p of SPLIT_PARTS) {
    const row = PART_ROW[p];
    // Claps by their own reader (every clear jump is a clap); on kicks and hats it hears ringing lows and shuffles as extra hits (MikeQ: 147 kicks for 79), so those keep readDrums.
    const found = row === "clap" ? readDrumPart(parts[p][0], parts[p][1], m.rate, m.bpm, row) : readDrums(parts[p][0], parts[p][1], m.rate, m.bpm, 0).hits.sort((a, b) => a.t - b.t);
    const kept: DrumHit[] = [];
    for (const h of found) {
      const size = h.db !== undefined ? Math.pow(10, h.db / 20) : h.vel;
      const last = kept.at(-1);
      if (last && h.t - last.t < 0.02) { if (size > (last.db !== undefined ? Math.pow(10, last.db / 20) : last.vel)) kept[kept.length - 1] = { ...h, row }; continue; }
      kept.push({ ...h, row });
    }
    const top = Math.max(1e-9, ...kept.map((h) => (h.db !== undefined ? Math.pow(10, h.db / 20) : h.vel)));
    hits.push(...kept.map((h) => ({ ...h, vel: Math.min(1, (h.db !== undefined ? Math.pow(10, h.db / 20) : h.vel) / top) })));
  }
  hits.sort((a, b) => a.t - b.t);
  const base = drumsFromReading({ ...quantise(hits, sps, 0, steps), hits }, m.bpm);
  const rowOf: Partial<Record<MakeRow, SplitPart>> = { kick: "kick", clap: "claps", hat: "hats" };
  for (const [r, p] of Object.entries(rowOf) as [MakeRow, SplitPart][]) {
    const silent = (partDb?.[p] ?? 0) < PART_SILENT_DB;
    const name = p === "claps" ? "claps & snares" : p === "hats" ? "hats & shakers" : "kick";
    base.rows[r] = { ...base.rows[r], doubtful: silent && base.rows[r].hits.length > 0, why: silent ? `next to nothing in the ${name} part: off in Mine` : null, note: silent ? `Next to nothing in the ${name} part` : null };
  }
  const hatsMono = toMono(parts.hats[0], parts.hats[1]);
  const reading = splitOpenHats(base, classifyHats(hatsMono, m.rate, base.rows.hat.hits.map((h) => h.t)), m.openHats ?? true);
  const tk = measureRows(parts.kick[0], parts.kick[1], m.rate, reading), tc = measureRows(parts.claps[0], parts.claps[1], m.rate, reading), th = measureRows(parts.hats[0], parts.hats[1], m.rate, reading);
  const targets = Object.fromEntries(MAKE_ROWS.map((r) => [r, r === "kick" ? tk[r] : r === "clap" ? tc[r] : th[r]])) as Record<MakeRow, RowTarget | null>;
  const partLevels = Object.fromEntries(SPLIT_PARTS.map((p) => { const x = { left: parts[p][0], right: parts[p][1], rate: m.rate }; return [p, { levelDb: rmsDb(x), lufs: lufs(x) }]; })) as Record<SplitPart, { levelDb: number; lufs: number }>;
  const heard = Object.fromEntries(SPLIT_PARTS.map((p) => [p, { frames: heardFrames(parts[p][0], parts[p][1], m.rate), levelDb: partLevels[p].levelDb, hits: Object.fromEntries(PART_ROWS[p].map((r) => [r, reading.rows[r].hits.length])) }])) as PartHeard;
  return {
    heard,
    type: "drums-read" as const, reading, targets, report: drumsReport(m.left, m.right, m.rate, m.bpm), levelDb: rmsDb(m), lufs: lufs(m),
    fromParts: true, partLevels,
  };
}
