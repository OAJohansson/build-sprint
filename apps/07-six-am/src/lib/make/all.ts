// Every layer of Mine together, and laid out over the whole song (night plan, step 8). Pure.
import { REBUILD_LANES, fillSlot, partFits, sectionIndexAt, slotHint, slotState, type RebuildSection } from "@/lib/rebuild";
import { legacyTrack } from "@/lib/studio-lanes";
import { newId, type Doc } from "@/lib/timeline";
import { fxRowOf, isFxPreset } from "./fx-synth";
import { libLaneType, libLoopFrom, type LibLoop } from "./lib-loop";
import type { LibrarySound } from "./library";

/** One layer as Make last rendered it, for the loop it was read from. `gainDb` puts it back at its own level. */
export type LayerOut = { key: string; loopKey: string; left: Float32Array; right: Float32Array; rate: number; gainDb?: number };

/** A saved part on its way into the song, with its level there (Studio dB). */
export type BuiltPart = LibrarySound & { level?: number };
/** Where the Studio plays a kick (DRUM_LIB_LEVEL_DB) and a bass (LIB_LEVEL_DB): the others keep their measured distance to it. */
const KICK_AT = -21, BASS_AT = -23;
/** The Studio level of each part from its level in Mine, so claps 18 dB under the kick stay there. None without a kick or a bass to hold on to. */
export function studioLevels(rows: { name: string; db?: number }[]): (number | undefined)[] {
  const of = (n: string) => rows.find((r) => r.name === n)?.db, kick = of("kick"), bass = of("bass"), shift = kick !== undefined ? KICK_AT - kick : bass !== undefined ? BASS_AT - bass : null;
  return rows.map((r) => (shift === null || r.db === undefined || !Number.isFinite(r.db) ? undefined : r.db + shift));
}

export function mixLayers(xs: { left: Float32Array; right: Float32Array; gainDb?: number }[], samples: number): { left: Float32Array; right: Float32Array } {
  const left = new Float32Array(samples), right = new Float32Array(samples);
  for (const x of xs) {
    const g = Math.pow(10, (x.gainDb ?? 0) / 20), n = Math.min(samples, x.left.length);
    for (let i = 0; i < n; i++) { left[i] += g * x.left[i]; right[i] += g * x.right[i]; }
  }
  return { left, right };
}

/** The lane whose hint says whether an unmeasured lane has anything to play. */
const FOLLOWS: Record<string, string> = { claps: "kick", perc: "hats", pads: "chords", lead: "chords" };
const wanted = (sec: RebuildSection, lane: string) => (slotHint(sec, lane) ?? (FOLLOWS[lane] ? slotHint(sec, FOLLOWS[lane]) : null)) === "has";

/** Something on the lane already plays inside these bars, wherever it starts (a block may run over several sections). */
const taken = (doc: Doc, lane: string, start: number, bars: number) => doc.regions.some((r) => r.lane === lane && r.start < start + bars && r.start + r.length > start);

/** An effect sits where a drop starts: the riser ends there, the hit and the fall begin there. */
function placeFx(doc: Doc, part: BuiltPart): Doc {
  const secs = doc.rebuild?.sections ?? [];
  let out = doc;
  secs.forEach((sec, i) => {
    if (i === 0 || !/^Drop/i.test(sec.name)) return;
    const riser = isFxPreset(part.preset) && fxRowOf(part.preset) === "riser", at = riser ? i - 1 : i, host = secs[at], bars = Math.min(part.pattern.bars, host.bars);
    if (slotState(out, at, "fx").state !== "empty" || taken(out, "fx", riser ? sec.start - bars : sec.start, bars)) return;
    const sounds = out.sounds ?? [], have = sounds.find((x) => x.source === "lib" && x.libId === part.id && x.type === "fx"), loop = have ?? libLoopFrom(part, "fx");
    if (!have && sounds.length >= 64) return;
    out = { ...out, sounds: have ? sounds : [...sounds, loop], regions: [...out.regions, { id: newId(), loopId: loop.id, track: legacyTrack("fx"), lane: "fx", start: riser ? sec.start - bars : sec.start, length: bars }] };
  });
  return out;
}

/** The sounds "Build the whole song" laid out earlier in this part's lane (they carry a level; what the owner placed doesn't). */
const laid = (doc: Doc, part: { preset: string; part: LibrarySound["part"] }) => {
  const type = libLaneType(part as LibrarySound), row = isFxPreset(part.preset) ? fxRowOf(part.preset) : null;
  return (doc.sounds ?? []).filter((x): x is LibLoop => x.source === "lib" && x.level !== undefined && x.type === type && (!row || (isFxPreset(x.preset) && fxRowOf(x.preset) === row)));
};
export const canSwap = (doc: Doc, part: { preset: string; part: LibrarySound["part"] }) => laid(doc, part).length > 0;
/** Puts new versions in place of the ones laid out earlier, in the same slots. */
export function swapParts(doc: Doc, parts: BuiltPart[]): { doc: Doc; swapped: number } {
  const next = new Map<string, LibLoop>();
  for (const p of parts) for (const x of laid(doc, p)) if (!next.has(x.id)) next.set(x.id, { ...libLoopFrom(p, x.type, x.id), level: p.level ?? x.level } as LibLoop);
  return { doc: { ...doc, sounds: (doc.sounds ?? []).map((x) => next.get(x.id) ?? x) }, swapped: next.size };
}

/** Would a part with this sound find an empty slot? Asked before it's saved, so a second press saves nothing for nothing. */
export const hasRoom = (doc: Doc, row: { preset: string; part: LibrarySound["part"] }, homeBar?: number) =>
  layOut(doc, [{ id: "probe", name: "probe", ...row, macros: {}, pattern: { bars: 1, notes: [{ step: 0, midi: 36, dur: 1, vel: 1 }] }, key: "C", scale: "minor", bpm: 120, source: null, tags: [], createdAt: "", updatedAt: "" } as unknown as LibrarySound], homeBar).filled > 0;

/** The built parts over the whole song: each in the sections where the map hears its layer. A slot that is
 *  already filled, or left empty on purpose, is never touched. `homeBar` is where the parts were built: they were
 *  heard there, so that section and its siblings (Drop 1, Drop 2) get them whatever the map's estimate says. */
// shortcut: one part per lane, so an open hat beside a closed one is saved but not laid out; add a lane if it's missed.
export function layOut(doc: Doc, parts: BuiltPart[], homeBar?: number): { doc: Doc; filled: number } {
  const before = doc.regions.length;
  const kind = (name: string) => name.replace(/\s*\d+$/, ""), r = doc.rebuild, home = r && homeBar ? kind(r.sections[sectionIndexAt(r, homeBar)].name) : null;
  let out = doc;
  for (const part of parts) {
    if (isFxPreset(part.preset)) { out = placeFx(out, part); continue; }
    const lane = REBUILD_LANES.find((l) => l.type !== "pads" && partFits(part, l.id)) ?? REBUILD_LANES.find((l) => partFits(part, l.id));
    if (!lane) continue;
    (out.rebuild?.sections ?? []).forEach((sec, i) => {
      if ((kind(sec.name) === home || wanted(sec, lane.id)) && slotState(out, i, lane.id).state === "empty" && !taken(out, lane.id, sec.start, sec.bars)) out = fillSlot(out, i, lane.id, part) ?? out;
    });
  }
  return { doc: out, filled: out.regions.length - before };
}
