// The personal sound library (S4, L146, L158): a sound and its loop, linked: the preset and its
// macro values (the sound) plus the note pattern (the loop), tagged with part, key, BPM and the
// source song, under a suggested name the owner can rename. Only the owner's own settings and
// measurements: never audio, and never audio of the original (L143). Pure: shapes, tag
// normalisation, the suggested name and the whitelist parsers the API uses (library.test.ts).
import { pitchClass, type Scale } from "@/lib/synths/theory";
import { bassPreset, clampMacros, isBassPreset, isBuiltBass, macroWord, type Macros, type MakePresetId } from "./presets";
import type { MakeNote } from "./render";
import { FX_KNOBS, FX_NOUN, clampFxMacros, fxPreset, isBuiltFx, registerFx, fxLengthWord, fxRowOf, isFxPreset, type FxKnobId, type FxMacros, type FxPresetId, type StaticFxId } from "./fx-synth";
import { POLY_KNOBS, clampPolyMacros, isBuiltPoly, isMelodyPreset, kindOf, melodyPreset, melodyRowOf, registerPoly, type MelodyPresetId, type PolyKnobId, type PolyMacros } from "./poly-synth";
import { normalChord, type ChordMark, type Hit } from "./chords-mine";
import { clampDrumMacros, drumSoundName, drumSoundTags, isDrumPreset, isDrumSoundId, kitRowOf, knobsOf, laneRowOf, rowOf, type DrumKnobId, type DrumMacros, type DrumPresetId, type DrumSoundId } from "./drum-synth";
import { kitSound } from "./kit-drum";
import { parseBuilt } from "./built";
import { parseBuiltBass, type BuiltBass } from "./built-bass";
import { isBuiltId } from "./built-ids";
import { parseFxRecipe, type FxRecipe } from "./built-fx";
import { parsePoly, type PolyRecipe } from "./built-poly";
import type { BuiltHit } from "./built-hit";

export const LIB_PARTS = ["bass", "drums", "other", "vocals"] as const;
export type LibPart = (typeof LIB_PARTS)[number];

type SoundBase = {
  id: string;
  name: string;
  part: LibPart;
  /** The loop: 1–4 bars of notes on the 16th grid (MIDI pitches in `key`; a drum row's hits carry
   *  the General MIDI drum note and their swing offset `off`, in 16ths). */
  pattern: { bars: 1 | 2 | 4; notes: MakeNote[] };
  key: string;
  scale: Scale;
  bpm: number;
  /** The song it was made from (title and SoundCloud URL), or null. */
  source: { title: string; url: string } | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};
/** A bass (S4) or, from Phase 5, one drum row (part "drums"; the preset says which row: kick, clap or hats). */
export type BassSound = Omit<SoundBase, "pattern"> & { pattern: { bars: DrumBars; notes: MakeNote[]; /** A built bass's recipe: numbers only (built-bass.ts). */ built?: BuiltBass } } & { preset: MakePresetId; macros: Macros };
/** Phase 7: `preset` may also be a sampled kit sound's id ("kick-909-round", kit-p7.ts). */
export type DrumSound = Omit<SoundBase, "pattern"> & { part: "drums"; preset: DrumSoundId; macros: DrumMacros; pattern: { bars: DrumBars; notes: MakeNote[]; /** A built sound's recipe: numbers only (built-hit.ts). */ built?: BuiltHit } };
/** Phase 7 slice 2 (R4, W6): a drum row saves exactly what it plays, so its repeat may be the whole 8- or 16-bar loop. */
export type DrumBars = 1 | 2 | 4 | 8 | 16;
export const DRUM_BARS = [1, 2, 4, 8, 16] as const;
/** A 16-bar row of 16ths. */
export const MAX_DRUM_NOTES = 256;
/** Phase 5 slice 2: a melody row (part "other"; the preset says the row: chords-… or lead-…), its
 *  notes in `key`, with a repeat of up to 16 bars. */
export type MelodySound = Omit<SoundBase, "pattern"> & { part: "other"; preset: MelodyPresetId; macros: PolyMacros; pattern: { bars: 1 | 2 | 4 | 8 | 16; notes: MakeNote[]; chords?: ChordMark[]; /** A built sound's recipe: numbers only (built-poly.ts). */ built?: PolyRecipe } };
/** Phase 5 slice 3: one FX row (part "other"; the preset says which: fx-impact-…, fx-down-…, fx-riser-…),
 *  one event per pass (its note carries the step it starts on and the key's root). */
export type FxSound = Omit<SoundBase, "pattern"> & { part: "other"; preset: FxPresetId; macros: FxMacros; pattern: { bars: 1 | 2 | 4 | 8; notes: MakeNote[]; /** A built effect's recipe: numbers only (built-fx.ts). */ built?: FxRecipe } };
export type LibrarySound = BassSound | DrumSound | MelodySound | FxSound;
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewSound = DistOmit<LibrarySound, "id" | "createdAt" | "updatedAt">;
export type SoundPatch = { name?: string; tags?: string[]; preset?: MakePresetId | DrumSoundId | MelodyPresetId | FxPresetId; macros?: Macros | DrumMacros | PolyMacros | FxMacros };
export const isDrumSound = <T extends { preset: string }>(s: T): s is T & { preset: DrumSoundId } => isDrumSoundId(s.preset);
export const isBassSound = (s: LibrarySound): s is BassSound => !isDrumSoundId(s.preset) && !isMelodyPreset(s.preset) && !isFxPreset(s.preset);
export const isFxSound = <T extends { preset: string }>(s: T): s is T & { preset: FxPresetId } => isFxPreset(s.preset);
export const isMelodySound = <T extends { preset: string }>(s: T): s is T & { preset: MelodyPresetId } => isMelodyPreset(s.preset);

export const MAX_TAGS = 12;
export const MAX_NAME = 60;
const MAX_TAG = 32;
const MAX_NOTES = 64;
/** Phase 5 melody: a progression of chords over up to 16 bars holds many more notes than a bassline. */
export const MAX_MELODY_NOTES = 512;
/** A melody row's repeat may be 8 or 16 bars (a progression); bass and drums keep 1, 2 or 4. */
export const MELODY_BARS = [1, 2, 4, 8, 16] as const;

/**
 * Tags as stored and searched: lower case, single spaces, no surrounding punctuation, at most 32
 * characters; duplicates and empties dropped; at most 12, in the order given.
 */
export function normalizeTags(tags: unknown[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    if (typeof t !== "string" && typeof t !== "number") continue;
    const v = String(t).normalize("NFC").toLowerCase().replace(/[\s_]+/g, " ").replace(/^[\s,.;:!?·#-]+|[\s,.;:!?·-]+$/g, "").slice(0, MAX_TAG).trim();
    if (v && !out.includes(v)) out.push(v);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/** The song's short title: no "(… remix)", "[feat. …]", "feat. …" or " - extra", at most 32 chars on a word. */
export function shortTitle(title: string): string {
  let t = title.normalize("NFC").replace(/\s*[([].*$/, "").replace(/\s+(feat\.?|ft\.?|featuring)\s.*$/i, "").replace(/\s+[-–—]\s+.*$/, "").trim();
  if (!t) t = title.trim();
  if (t.length <= 32) return t;
  const cut = t.slice(0, 32);
  return (cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut).replace(/[\s,.;:-]+$/, "") + "…";
}

const PRESET_WORD: Partial<Record<MakePresetId, string>> = { "round-sub": "Round", "rubber-pluck": "Rubbery", reese: "Rolling", "acid-line": "Squelchy" };

/** A word for the sound, from its strongest macro when one stands out, else from its preset. */
export function soundWord(preset: MakePresetId, m: Macros): string {
  if (isBuiltBass(preset)) return "Built";
  if (m.wobble >= 0.4) return "Wobbly";
  if (m.drive >= 0.6) return "Gritty";
  if (m.pitchDrop >= 0.5 && m.length <= 0.4) return "Rubbery";
  if (m.width >= 0.6) return "Wide";
  if (macroWord("tone", m.tone) === "bright" && preset !== "acid-line") return "Bright";
  if (macroWord("tone", m.tone) === "dark" && preset === "round-sub") return "Deep";
  // Phase 7: a new starting sound is named by its own feel word ("Glassy", "Woody").
  return PRESET_WORD[preset] ?? bassPreset(preset).feel.charAt(0).toUpperCase() + bassPreset(preset).feel.slice(1);
}

/** The suggested library name (L158, T83): "Rubbery bass, from Lost in The Loop". */
export function suggestName(part: LibPart, preset: MakePresetId, m: Macros, songTitle?: string | null): string {
  const what = `${soundWord(preset, m)} ${part}`;
  const s = songTitle ? shortTitle(songTitle) : "";
  return (s ? `${what}, from ${s}` : what).slice(0, MAX_NAME);
}

/** The tags a new sound gets: part, preset tags, key, BPM, song. */
export function suggestTags(part: LibPart, preset: MakePresetId, key: string, scale: Scale, bpm: number, songTitle?: string | null): string[] {
  return normalizeTags([part, ...bassPreset(preset).tags, `${key} ${scale}`, `${Math.round(bpm)} bpm`, songTitle ? shortTitle(songTitle) : ""]);
}

// ── Parsers (the browser sends these; keep only what we expect) ─────────────────────────────────

const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const cleanName = (v: unknown) => (typeof v === "string" ? v.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, MAX_NAME) : "");

/** A loop's notes we can trust (on the 16th grid inside `bars`, MIDI 12–96), sorted, or null. */
export function parseNotes(v: unknown, bars: number, max = MAX_NOTES): MakeNote[] | null {
  if (!Array.isArray(v) || v.length > max) return null;
  const out: MakeNote[] = [];
  for (const x of v) {
    const o = (x ?? {}) as Record<string, unknown>;
    // FX-R2: a note may last its whole pass (an FX event on an 8-bar pass is 128 16ths); 64 as before up to 4 bars.
    const step = num(o.step, 0, bars * 16 - 1), midi = num(o.midi, 12, 96), dur = num(o.dur, 0.25, Math.max(64, bars * 16)), vel = num(o.vel, 0, 1);
    if (step === null || midi === null || dur === null || vel === null || !Number.isInteger(step) || !Number.isInteger(midi)) return null;
    // Phase 5: a drum hit's swing offset (16ths); bass notes never have one, so they parse as before.
    const off = num(o.off, -0.5, 0.5);
    out.push(off === null ? { step, midi, dur, vel } : { step, midi, dur, vel, off });
  }
  return out.sort((a, b) => a.step - b.step);
}

/** A new sound we can trust, or null. Unknown fields (and anything like audio) are dropped. */
export function parseNewSound(raw: unknown): NewSound | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (isDrumSoundId(r.preset)) return parseDrumSound(r, r.preset);
  if (isMelodyPreset(r.preset)) return parseMelodySound(r, r.preset);
  if (isFxPreset(r.preset)) return parseFxSound(r, r.preset);
  if (!isBassPreset(r.preset)) return null;
  const preset = r.preset;
  const part = LIB_PARTS.find((p) => p === r.part);
  const scale = r.scale === "major" || r.scale === "minor" ? r.scale : null;
  const key = typeof r.key === "string" && pitchClass(r.key) !== null ? r.key.trim() : null;
  const bpm = num(r.bpm, 40, 220);
  const pat = (r.pattern ?? {}) as Record<string, unknown>;
  // 22 Dec: a bass line that doesn't repeat is saved whole, up to 16 bars.
  const bars = DRUM_BARS.find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, MAX_DRUM_NOTES) : null;
  const built = isBuiltBass(preset) ? parseBuiltBass(pat.built) : null;
  if (isBuiltBass(preset) && !built) return null; // a built sound is nothing without its recipe
  if (!part || !scale || !key || bpm === null || !bars || !notes) return null;
  const src = r.source as Record<string, unknown> | null | undefined;
  const source = src && typeof src.url === "string" && /^https:\/\/(on\.|m\.)?soundcloud\.com\/\S+$/i.test(src.url) && src.url.length <= 600
    ? { url: src.url, title: typeof src.title === "string" ? src.title.slice(0, 300) : "" } : null;
  const macros = clampMacros(preset, (r.macros ?? {}) as Partial<Macros>);
  const name = cleanName(r.name) || suggestName(part, preset, macros, source?.title);
  const tags = normalizeTags(Array.isArray(r.tags) ? r.tags : suggestTags(part, preset, key, scale, bpm, source?.title));
  return { name, part, preset, macros, pattern: { bars, notes, ...(built ? { built } : {}) }, key, scale, bpm: Math.round(bpm * 100) / 100, source, tags };
}

const sourceOf = (src: Record<string, unknown> | null | undefined) =>
  src && typeof src.url === "string" && /^https:\/\/(on\.|m\.)?soundcloud\.com\/\S+$/i.test(src.url) && src.url.length <= 600
    ? { url: src.url, title: typeof src.title === "string" ? src.title.slice(0, 300) : "" } : null;

/** A drum row's sound (Phase 5, P9): part "drums", the row's preset and knobs, its hits. */
function parseDrumSound(r: Record<string, unknown>, preset: DrumSoundId): NewSound | null {
  const scale = r.scale === "major" || r.scale === "minor" ? r.scale : null;
  const key = typeof r.key === "string" && pitchClass(r.key) !== null ? r.key.trim() : null;
  const bpm = num(r.bpm, 40, 220);
  const pat = (r.pattern ?? {}) as Record<string, unknown>;
  const bars = DRUM_BARS.find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, MAX_DRUM_NOTES) : null;
  if (r.part !== "drums" || !scale || !key || bpm === null || !bars || !notes) return null;
  const source = sourceOf(r.source as Record<string, unknown> | null | undefined);
  const built = isBuiltId(preset) ? parseBuilt(pat.built) : null;
  if (isBuiltId(preset) && !built) return null; // a built sound is nothing without its recipe
  const macros = clampDrumMacros(preset, (r.macros ?? {}) as Record<string, unknown>);
  const name = cleanName(r.name) || suggestDrumName(preset, macros, source?.title);
  const tags = normalizeTags(Array.isArray(r.tags) ? r.tags : suggestDrumTags(preset, bpm, source?.title, macros));
  return { name, part: "drums", preset, macros, pattern: { bars, notes, ...(built ? { built } : {}) }, key, scale, bpm: Math.round(bpm * 100) / 100, source, tags };
}

/** A melody row's sound (Phase 5 slice 2): part "other", the row's preset and six knobs, its notes. */
function parseMelodySound(r: Record<string, unknown>, preset: MelodyPresetId): NewSound | null {
  const scale = r.scale === "major" || r.scale === "minor" ? r.scale : null;
  const key = typeof r.key === "string" && pitchClass(r.key) !== null ? r.key.trim() : null;
  const bpm = num(r.bpm, 40, 220);
  const pat = (r.pattern ?? {}) as Record<string, unknown>;
  const bars = MELODY_BARS.find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, MAX_MELODY_NOTES) : null;
  if (r.part !== "other" || !scale || !key || bpm === null || !bars || !notes) return null;
  const built = isBuiltPoly(preset) ? parsePoly(pat.built) : null;
  if (isBuiltPoly(preset) && !built) return null; // a built sound is nothing without its recipe
  if (built) registerPoly(preset, built);
  const source = sourceOf(r.source as Record<string, unknown> | null | undefined);
  const macros = clampPolyMacros(preset, (r.macros ?? {}) as Record<string, unknown>);
  const name = cleanName(r.name) || suggestMelodyName(preset, macros, source?.title);
  const tags = normalizeTags(Array.isArray(r.tags) ? r.tags : suggestMelodyTags(preset, key, scale, bpm, source?.title, macros));
  const chords = parseChordMarks(pat.chords, bars);
  return { name, part: "other", preset, macros, pattern: { bars, notes, ...(chords ? { chords } : {}), ...(built ? { built } : {}) }, key, scale, bpm: Math.round(bpm * 100) / 100, source, tags };
}

/** Phase 6 slice 1: the chord names saved with a chords row (K8), each over a stretch of the repeat; anything else is dropped. */
export function parseChordMarks(raw: unknown, bars: number): ChordMark[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > bars * 2) return null;
  const out: ChordMark[] = [];
  for (const x of raw) {
    const o = (x ?? {}) as Record<string, unknown>;
    const step = num(o.step, 0, bars * 16 - 1), steps = num(o.steps, 1, bars * 16), name = typeof o.name === "string" ? normalChord(o.name.slice(0, 12)) : null;
    if (step === null || steps === null || !Number.isInteger(step) || !Number.isInteger(steps) || !name) return null;
    const mark: ChordMark = { step, steps, name };
    // Slice 2 (H9): the owner's own notes (MIDI, up to 8) and hits (16ths inside the mark, up to 32), when edited.
    if (o.notes !== undefined) {
      if (!Array.isArray(o.notes) || !o.notes.length || o.notes.length > 8) return null;
      const notes = o.notes.map((x) => num(x, 24, 108));
      if (notes.some((x) => x === null || !Number.isInteger(x))) return null;
      mark.notes = [...new Set(notes as number[])].sort((a, b) => a - b);
    }
    if (o.hits !== undefined) {
      if (!Array.isArray(o.hits) || o.hits.length > 32) return null;
      const hits: Hit[] = [];
      for (const h of o.hits) {
        const x = (h ?? {}) as Record<string, unknown>, at = num(x.at, 0, steps - 1), len = num(x.len, 0.25, steps), off = x.off === undefined ? 0 : num(x.off, -0.5, 0.5);
        if (at === null || len === null || off === null || !Number.isInteger(at)) return null;
        hits.push(off ? { at, len: Math.round(len * 100) / 100, off: Math.round(off * 100) / 100 } : { at, len: Math.round(len * 100) / 100 });
      }
      mark.hits = hits.sort((a, b) => a.at - b.at);
    }
    out.push(mark);
  }
  return out.sort((a, b) => a.step - b.step);
}

/** An FX row's sound (slice 3): part "other", the row's preset and knobs, one event per pass. */
function parseFxSound(r: Record<string, unknown>, preset: FxPresetId): NewSound | null {
  const scale = r.scale === "major" || r.scale === "minor" ? r.scale : null;
  const key = typeof r.key === "string" && pitchClass(r.key) !== null ? r.key.trim() : null;
  const bpm = num(r.bpm, 40, 220);
  const pat = (r.pattern ?? {}) as Record<string, unknown>;
  const bars = ([1, 2, 4, 8] as const).find((b) => b === pat.bars) ?? null;
  const notes = bars ? parseNotes(pat.notes, bars, 4) : null;
  if (r.part !== "other" || !scale || !key || bpm === null || !bars || !notes) return null;
  const built = isBuiltFx(preset) ? parseFxRecipe(pat.built) : null;
  if (isBuiltFx(preset) && !built) return null; // a built sound is nothing without its recipe
  if (built) registerFx(built, preset);
  const source = sourceOf(r.source as Record<string, unknown> | null | undefined);
  const macros = clampFxMacros(preset, (r.macros ?? {}) as Record<string, unknown>);
  const name = cleanName(r.name) || suggestFxName(preset, macros, source?.title);
  const tags = normalizeTags(Array.isArray(r.tags) ? r.tags : suggestFxTags(preset, key, scale, bpm, source?.title, macros));
  return { name, part: "other", preset, macros, pattern: { bars, notes, ...(built ? { built } : {}) }, key, scale, bpm: Math.round(bpm * 100) / 100, source, tags };
}

/** FX names, preset first: "Sub drop", "Dark fall", "Bright noise riser", then a knob word (T132). */
const FX_NAME: Record<StaticFxId, string> = {
  "fx-impact-big": "Big hit", "fx-impact-subdrop": "Sub drop", "fx-impact-crash": "Crash hit", "fx-down-dark": "Dark fall", "fx-down-noise": "Noise fall",
  "fx-riser-noise": "Bright noise riser", "fx-riser-revcrash": "Reverse crash", "fx-riser-synth": "Synth riser",
};
const FX_KNOB_WORD: Record<FxKnobId, [string, string]> = { size: ["big", "small"], tone: ["bright", "dark"], tail: ["long", "short"], drop: ["deep", "slight"], length: ["long", "short"], rise: ["long", "short"], width: ["wide", "narrow"] };
export function fxWord(preset: FxPresetId, m: FxMacros): string | null {
  const home = clampFxMacros(preset, undefined), full = clampFxMacros(preset, m);
  const far = FX_KNOBS[fxRowOf(preset)].map((id) => ({ id, d: (full[id] ?? 0) - (home[id] ?? 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  return far && Math.abs(far.d) >= NAME_MOVE ? FX_KNOB_WORD[far.id][far.d > 0 ? 0 : 1] : null;
}
export function suggestFxName(preset: FxPresetId, m: FxMacros, songTitle?: string | null): string {
  const nameOf = isBuiltFx(preset) ? fxPreset(preset).name : FX_NAME[preset as StaticFxId], w = fxWord(preset, m), base = w ? `${nameOf}, ${w}` : nameOf;
  const s = songTitle ? shortTitle(songTitle) : "";
  return (s ? `${base}, from ${s}` : base).slice(0, MAX_NAME);
}
export function suggestFxTags(preset: FxPresetId, key: string, scale: Scale, bpm: number, songTitle?: string | null, m?: FxMacros): string[] {
  // FX-F4: the length as the knob shows it ("2.6 bars"), not the block's rounded-up pass.
  return normalizeTags(["fx", FX_NOUN[fxRowOf(preset)], ...fxPreset(preset).tags, (m && fxWord(preset, m)) ?? "", fxLengthWord(preset, m ?? {}), `${key} ${scale}`, `${Math.round(bpm)} bpm`, songTitle ? shortTitle(songTitle) : ""]);
}

/** A melody sound's name, preset first: "Stab chords", "Pluck lead", then a knob word (as drums, T132). */
const MELODY_KNOB_WORD: Record<PolyKnobId, [string, string]> = { tone: ["bright", "dark"], length: ["long", "short"], attack: ["swelling", "hard"], detune: ["thick", "plain"], width: ["wide", "narrow"], space: ["roomy", "dry"] };
export function melodyWord(preset: MelodyPresetId, m: PolyMacros): string | null {
  const home = melodyPreset(preset).macros, full = clampPolyMacros(preset, m);
  const far = POLY_KNOBS.map((id) => ({ id, d: full[id] - home[id] })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  return far && Math.abs(far.d) >= NAME_MOVE ? MELODY_KNOB_WORD[far.id][far.d > 0 ? 0 : 1] : null;
}
export const melodyNoun = (preset: MelodyPresetId) => (melodyRowOf(preset) === "lead" ? "lead" : kindOf(preset) === "pad" ? "pads" : "chords");
export function suggestMelodyName(preset: MelodyPresetId, m: PolyMacros, songTitle?: string | null): string {
  const w = melodyWord(preset, m);
  const base = isBuiltPoly(preset) ? melodyPreset(preset).name : `${melodyPreset(preset).name} ${melodyNoun(preset)}`;
  const s = songTitle ? shortTitle(songTitle) : "";
  return (s ? `${w ? `${base}, ${w}` : base}, from ${s}` : w ? `${base}, ${w}` : base).slice(0, MAX_NAME);
}
export function suggestMelodyTags(preset: MelodyPresetId, key: string, scale: Scale, bpm: number, songTitle?: string | null, m?: PolyMacros): string[] {
  return normalizeTags([melodyNoun(preset), ...melodyPreset(preset).tags, (m && melodyWord(preset, m)) ?? "", `${key} ${scale}`, `${Math.round(bpm)} bpm`, songTitle ? shortTitle(songTitle) : ""]);
}

/** What a drum row's sound is called: kick, clap, snare, rim or hats (the row's noun, by preset). */
/** Phase 7: a kit sound's noun, from its row and family ("closed hat", "snare", "conga"). */
const KIT_NOUN: Record<string, string> = {
  snap: "snap", rim: "rim", "tight snare": "snare", "roomy snare": "snare", "acoustic snare": "snare", "lo-fi snare": "snare", brush: "snare",
  shakers: "shaker", tambourine: "tambourine", "congas / bongos": "conga", cowbell: "cowbell", "clave / woodblock": "clave", toms: "tom", "claps-and-hands": "clap",
  "ride bell": "ride bell", "crash / splash": "crash",
};
const KIT_ROW_NOUN = { kick: "kick", clap: "clap", hat: "closed hat", ohat: "open hat", perc: "percussion", ride: "ride" } as const;

export function drumNoun(preset: DrumSoundId): string {
  if (!isDrumPreset(preset)) { const k = kitSound(preset); return KIT_NOUN[k.family] ?? KIT_ROW_NOUN[kitRowOf(preset)]; }
  if (preset === "clap-tight-snare") return "snare";
  if (preset === "clap-rim") return "rim";
  return rowOf(preset) === "clap" ? "clap" : rowOf(preset);
}

/** U8 (user test 12 Nov): a drum sound is named from its preset first ("Deep 909 kick"). */
const DRUM_NAME: Record<DrumPresetId, string> = {
  "kick-deep-909": "Deep 909 kick", "kick-punch": "Punch kick", "kick-round-808": "Round 808 kick", "kick-tight": "Tight kick",
  "clap-wide": "Wide clap", "clap-snap": "Snap", "clap-rim": "Rim", "clap-tight-snare": "Tight snare",
  "hats-open-909": "Open 909 hats", "hats-closed-tick": "Closed hats", "hats-shaker": "Shaker", "hats-ride": "Ride",
};
/** What a knob turned well up or down says about the sound. */
const KNOB_WORD: Record<DrumKnobId, [string, string]> = {
  tune: ["high", "low"], decay: ["long", "short"], click: ["clicky", "soft"], drive: ["gritty", "clean"], tone: ["bright", "dark"],
  snap: ["crisp", "soft"], room: ["roomy", "dry"], length: ["long", "short"], width: ["wide", "narrow"], pitch: ["high", "low"],
};
/** A knob this far from the preset's own value earns a word in the name. */
export const NAME_MOVE = 0.25;

/** A kit sound's name with its noun, unless the name already says it: "House bounce kick", "909 clap", "909 closed hat". */
export function kitSoundTitle(preset: DrumSoundId): string {
  const name = drumSoundName(preset), noun = drumNoun(preset), low = name.toLowerCase();
  if (low.includes(noun.split(" ").pop()!)) return name;
  return `${name} ${noun.split(" ").filter((w) => !low.split(" ").includes(w)).join(" ")}`;
}

/** Then knob words: the word of the knob turned furthest from the preset's own value, if it moved far. */
export function drumWord(preset: DrumSoundId, m: DrumMacros): string | null {
  const home = clampDrumMacros(preset, undefined);
  const far = knobsOf(preset).map((id) => ({ id, d: (m[id] ?? 0) - (home[id] ?? 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  return far && Math.abs(far.d) >= NAME_MOVE ? KNOB_WORD[far.id][far.d > 0 ? 0 : 1] : null;
}

/** The suggested name for a drum row's sound: "Deep 909 kick, from Lost in The Loop", "Wide clap, roomy, from …". */
export function suggestDrumName(preset: DrumSoundId, m: DrumMacros, songTitle?: string | null): string {
  const w = drumWord(preset, m), title = isDrumPreset(preset) ? DRUM_NAME[preset] : kitSoundTitle(preset);
  const what = w ? `${title}, ${w}` : title;
  const s = songTitle ? shortTitle(songTitle) : "";
  return (s ? `${what}, from ${s}` : what).slice(0, MAX_NAME);
}

/** A drum sound's tags, matching its name: its noun, the preset's tags, the knob word, BPM, song (no key). */
export function suggestDrumTags(preset: DrumSoundId, bpm: number, songTitle?: string | null, m?: DrumMacros): string[] {
  return normalizeTags([drumNoun(preset), ...drumSoundTags(preset), (m && drumWord(preset, m)) ?? "", `${Math.round(bpm)} bpm`, songTitle ? shortTitle(songTitle) : ""]);
}

/** A rename / retag / re-tune we can trust (empty object when nothing usable). */
export function parseSoundPatch(raw: unknown, current: Pick<LibrarySound, "preset">): SoundPatch {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: SoundPatch = {};
  const name = cleanName(r.name);
  if (name) out.name = name;
  if (Array.isArray(r.tags)) out.tags = normalizeTags(r.tags);
  if (isFxPreset(current.preset)) {
    const row = fxRowOf(current.preset);
    const preset = isFxPreset(r.preset) && fxRowOf(r.preset) === row && (!isBuiltFx(r.preset) || r.preset === current.preset) ? r.preset : null;
    if (preset) out.preset = preset;
    if (r.macros && typeof r.macros === "object") out.macros = clampFxMacros(preset ?? current.preset, r.macros as Record<string, unknown>);
    return out;
  }
  if (isMelodyPreset(current.preset)) {
    const row = melodyRowOf(current.preset);
    const preset = isMelodyPreset(r.preset) && melodyRowOf(r.preset) === row && (!isBuiltPoly(r.preset) || r.preset === current.preset) ? r.preset : null;
    if (preset) out.preset = preset;
    if (r.macros && typeof r.macros === "object") out.macros = clampPolyMacros(preset ?? current.preset, r.macros as Record<string, unknown>);
    return out;
  }
  if (isDrumSoundId(current.preset)) {
    // A drum sound stays on its row (a kick stays a kick: its lane depends on it); Phase 7: synth or sampled.
    const row = laneRowOf(current.preset);
    const preset = isDrumSoundId(r.preset) && laneRowOf(r.preset) === row && (!isBuiltId(r.preset) || r.preset === current.preset) ? r.preset : null;
    if (preset) out.preset = preset;
    if (r.macros && typeof r.macros === "object") out.macros = clampDrumMacros(preset ?? current.preset, r.macros as Record<string, unknown>);
    return out;
  }
  const preset = isBassPreset(r.preset) && (!isBuiltBass(r.preset) || r.preset === current.preset) ? r.preset : null;
  if (preset) out.preset = preset;
  if (r.macros && typeof r.macros === "object") out.macros = clampMacros(preset ?? (current.preset as MakePresetId), r.macros as Partial<Macros>);
  return out;
}

// ── Saving from Make (S4 fix, S5-1) ──────────────────────────────────────────────────────────────

/** A sound's identity in Make: its preset and knob values (rounded), whatever its name. */
export const soundId = (preset: MakePresetId | DrumSoundId | MelodyPresetId | FxPresetId, m: Macros | DrumMacros | PolyMacros | FxMacros) => { const v = m as Record<string, number>; return `${preset}|${Object.keys(v).sort().map((k) => Math.round(v[k] * 1000)).join(",")}`; };

/**
 * What "Save to library" does now, given the last sound saved (or loaded) here: nothing when it's
 * that sound under that name; a rename (PATCH) when only the name changed; a new sound (POST)
 * otherwise.
 */
export function saveAction(now: { sound: string; name: string }, last: { id: string; sound: string; name: string } | null): { kind: "none" } | { kind: "patch"; id: string } | { kind: "post" } {
  if (!last || last.sound !== now.sound) return { kind: "post" };
  const a = now.name.replace(/\s+/g, " ").trim(), b = last.name.replace(/\s+/g, " ").trim();
  return !a || a === b ? { kind: "none" } : { kind: "patch", id: last.id };
}
