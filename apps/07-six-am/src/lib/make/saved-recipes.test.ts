import { describe, expect, it } from "vitest";
import { fxPreset, registerFx } from "./fx-synth";
import { FX_BANDS, FX_POINTS, type FxRecipe } from "./built-fx";
import { buildPoly } from "./built-poly";
import { libLoopFrom, parseLibLoop, renderLibPass } from "./lib-loop";
import { builtPolyId, polyRecipe, renderPoly } from "./poly-synth";

/** A recipe as the database gives it back: the same numbers, its fields in another order (jsonb). */
const jsonb = (v: unknown): unknown => (Array.isArray(v) ? v.map(jsonb) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1)).map(([k, x]) => [k, jsonb(x)])) : v);
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const track = { key: "A", scale: "minor" as const, bpm: 124 };
const saved = (preset: string, bars: number, built: unknown) => ({ id: "1", name: "x", part: "other", preset, macros: {}, pattern: { bars, notes: [{ step: 0, midi: 57, dur: 16 * bars, vel: 1 }], built }, key: "A", scale: "minor", bpm: 124, source: null, tags: [], createdAt: "", updatedAt: "" });

describe("built sounds after a round trip through the database", () => {
  it("still plays its own chords", () => {
    const barS = 240 / 124, notes = [0, 1, 2, 3].flatMap((i) => [57, 60, 64].map((midi) => ({ t: (i * barS) / 2, dur: barS / 2, midi, vel: 0.8 })));
    const src = renderPoly("chords-pad", {}, notes, { lenS: 2 * barS, bpm: 124 }), r = { ...buildPoly(src.left, 0, notes)!.recipes[0]!, pump: Array.from({ length: 16 }, (_, i) => 0.5 + i / 32) };
    const preset = builtPolyId("chords", r), back = jsonb(r);
    expect(polyRecipe(preset)).toBeNull();
    const loop = parseLibLoop(jsonb(libLoopFrom(saved(preset, 1, back) as never)))!;
    expect(polyRecipe(preset)).not.toBeNull();
    expect(peak(renderLibPass(loop, track).left)).toBeGreaterThan(0.01);
  });
  it("still plays its own riser", () => {
    const r: FxRecipe = { v: 1, row: "riser", bars: 2, width: 0.3, level: -12, bands: Array.from({ length: FX_BANDS }, (_, b) => Array.from({ length: FX_POINTS }, (_, i) => (b === 12 ? -20 + (20 * i) / (FX_POINTS - 1) : -60))) };
    const back = jsonb(r) as FxRecipe, preset = "fx-riser-built00c0ffee";
    expect(registerFx(back)).not.toBe(preset);
    const loop = parseLibLoop(jsonb(libLoopFrom({ ...saved(preset, 2, back) } as never)))!;
    expect(loop.preset).toBe(preset);
    expect(fxPreset(loop.preset as never).macros.rise).toBeCloseTo(0.5, 2); // 2 bars, from its own recipe
    expect(peak(renderLibPass(loop, track).left)).toBeGreaterThan(0.01);
  });
});
