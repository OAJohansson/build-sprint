import { describe, expect, it } from "vitest";
import { builtBassId, parseBuiltBass, registerBuiltBass } from "./built-bass";
import { buildNotes } from "./built-note";
import { heardFrames, loopDistance } from "./heard";
import { libLoopFrom, parseLibLoop, renderLibPass } from "./lib-loop";
import { parseNewSound } from "./library";
import { notesFromSteps } from "./line";
import { bassPreset, synthParams } from "./presets";
import { renderBass, type MakeNote } from "./render";

const bpm = 125, sps = 60 / bpm / 4;
const notes: MakeNote[] = [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30].map((step, i) => ({ step, midi: i % 3 === 2 ? 36 : 33, dur: 2, vel: 0.9 }));

describe("a bass built from measurements", () => {
  const src = renderBass(notes, synthParams("filtered-saw", { ...bassPreset("filtered-saw").macros, length: 1 }), { bpm, steps: 32 });
  const x = src.left;
  const built = { ...buildNotes(x, notes.map((n) => ({ t: n.step * sps, midi: n.midi, durS: n.dur * sps, vel: n.vel })))!, pump: null };
  const id = builtBassId(built);

  it("sounds far closer to the original than another preset does", () => {
    registerBuiltBass(id, built);
    const mine = renderBass(notes, synthParams(id, bassPreset(id).macros), { bpm, steps: 32 }), other = renderBass(notes, synthParams("sine-sub", bassPreset("sine-sub").macros), { bpm, steps: 32 });
    const a = heardFrames(x, x, 44100), d = (r: { left: Float32Array; right: Float32Array }) => loopDistance(a, heardFrames(r.left, r.right, 44100));
    expect(d(mine)).toBeLessThan(6);
    expect(d(mine)).toBeLessThan(d(other) / 2);
  });

  it("is saved with its recipe, and refused without it", () => {
    const raw = { name: "x", part: "bass", preset: id, macros: {}, pattern: { bars: 2, notes, built }, key: "A", scale: "minor", bpm, source: null };
    const s = parseNewSound(JSON.parse(JSON.stringify(raw)));
    expect(s && "built" in s.pattern && s.pattern.built).toEqual(parseBuiltBass(built));
    expect(parseNewSound({ ...raw, pattern: { bars: 2, notes } })).toBeNull();
    const l = parseLibLoop(JSON.parse(JSON.stringify(libLoopFrom({ ...s!, id: "1", createdAt: "", updatedAt: "" } as never))))!;
    expect(renderLibPass(l, { key: "A", scale: "minor", bpm }).left.some((v) => Math.abs(v) > 0.01)).toBe(true);
  });
});

describe("notesFromSteps", () => {
  it("keeps a held note through the kick's dips, and hears a real gap as a new note", () => {
    const at = (level: number, midi: number | null, onset = false) => ({ onset, midi, level, rise: onset ? 8 : 0 });
    const held = Array.from({ length: 16 }, (_, k) => at(k % 4 === 0 ? -14 : -6, 38, k % 4 === 1));
    expect(notesFromSteps(held)).toEqual([expect.objectContaining({ step: 0, midi: 38, dur: 16 })]);
    const struck = [at(-6, 33, true), at(-10, 33), at(-60, null), at(-60, null), at(-6, 33, true), at(-60, null), at(-6, 36, true), at(-7, 36)];
    expect(notesFromSteps(struck).map((n) => [n.step, n.midi])).toEqual([[0, 33], [4, 33], [6, 36]]);
  });
});
