import { describe, expect, it } from "vitest";
import { buildPoly, parsePoly } from "./built-poly";
import { heardFrames, loopDistance } from "./heard";
import { libLoopFrom, parseLibLoop, renderLibPass } from "./lib-loop";
import { parseNewSound } from "./library";
import { builtPolyId, registerPoly, renderPoly, type PolyNote } from "./poly-synth";

const bpm = 124, sps = 60 / bpm / 4;
// Two chords, struck hard and softly in turn, that ring into each other.
const notes: PolyNote[] = [0, 3, 8, 11, 16, 19, 24, 27].flatMap((st, i) => (st < 16 ? [57, 60, 64] : [53, 57, 60]).map((midi) => ({ t: st * sps, dur: 2.5 * sps, midi, vel: i % 2 ? 0.25 : 1 })));

describe("chords built from measurements", () => {
  const src = renderPoly("chords-keys", { space: 0, width: 0, detune: 0 }, notes, { lenS: 32 * sps, bpm }), a = heardFrames(src.left, src.right, 44100);
  const got = buildPoly(src.left, 0, notes.map((n) => ({ ...n, vel: 0.6 })))!, r = got.recipes[0]!, id = builtPolyId("chords", r);
  registerPoly(id, r);

  it("finds the sound, and which chords were played softly", () => {
    const mine = renderPoly(id, {}, notes.map((n, i) => ({ ...n, vel: got.vels[i] })), { lenS: 32 * sps, bpm }), other = renderPoly("chords-pad", {}, notes, { lenS: 32 * sps, bpm });
    const d = (x: { left: Float32Array; right: Float32Array }) => loopDistance(a, heardFrames(x.left, x.right, 44100));
    expect(d(mine)).toBeLessThan(8);
    expect(d(mine)).toBeLessThan(d(other));
    const mean = (soft: boolean) => { const v = got.vels.filter((_, i) => (notes[i].vel < 0.5) === soft); return v.reduce((x, y) => x + y, 0) / v.length; };
    expect(mean(true)).toBeLessThan(mean(false) * 0.7);
  });

  it("is saved with its recipe, refused without it, and plays as a Studio block", () => {
    const raw = { name: "x", part: "other", preset: id, macros: {}, pattern: { bars: 2, notes: notes.map((n) => ({ step: Math.round(n.t / sps), midi: n.midi, dur: 2.5, vel: 0.8 })), built: r }, key: "A", scale: "minor", bpm, source: null };
    const s = parseNewSound(JSON.parse(JSON.stringify(raw)));
    expect(s && "built" in s.pattern && s.pattern.built).toEqual(parsePoly(r));
    expect(parseNewSound({ ...raw, pattern: { ...raw.pattern, built: { ...r, tone: [] } } })).toBeNull();
    const l = parseLibLoop(JSON.parse(JSON.stringify(libLoopFrom({ ...s!, id: "1", createdAt: "", updatedAt: "" } as never))))!;
    expect(renderLibPass(l, { key: "A", scale: "minor", bpm }).left.some((v) => Math.abs(v) > 0.01)).toBe(true);
  });
});
