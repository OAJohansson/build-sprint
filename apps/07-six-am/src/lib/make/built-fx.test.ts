import { describe, expect, it } from "vitest";
import { buildFx, fxFromSong, hearFx, parseFxRecipe } from "./built-fx";
import { fxPreset, registerFx, renderFxEvent } from "./fx-synth";
import { heardFrames, loopDistance } from "./heard";
import { libLoopFrom, parseLibLoop, renderLibPass } from "./lib-loop";
import { parseNewSound } from "./library";
import { renderPoly } from "./poly-synth";

const rate = 44100, barS = 240 / 124, loopS = 4 * barS;
// Four bars of chords with a noise riser under them, over the last two bars.
const chords = renderPoly("chords-pad", {}, [0, 1, 2, 3].flatMap((b) => [57, 60, 64].map((midi) => ({ t: b * barS, dur: barS, midi, vel: 0.8 }))), { lenS: loopS, bpm: 124 });
const [rl, rr] = renderFxEvent("fx-riser-noise", { rise: 0.5, tone: 0.6, width: 0.5 }, 2 * barS, 33, rate);
const L = chords.left.slice(), R = chords.right.slice(), at = Math.round(2 * barS * rate);
for (let i = 0; i < rl.length && at + i < L.length; i++) { L[at + i] += rl[i]; R[at + i] += rr[i]; }

describe("effects built from the song", () => {
  it("hears a riser under chords, and none where there is none", () => {
    const h = hearFx(L, R, rate, "riser", loopS, barS, loopS);
    expect(h?.bars).toBeGreaterThanOrEqual(1);
    expect(hearFx(chords.left, chords.right, rate, "riser", loopS, barS, loopS)).toBeNull();
  });
  it("builds one nearer to it than the other usual risers, and saves it with its recipe", () => {
    const r = buildFx(L, R, rate, "riser", 2 * barS, 2 * barS, 2, -20)!, id = registerFx(r), t = heardFrames(rl, rr, rate);
    const d = (x: [Float32Array, Float32Array]) => loopDistance(t, heardFrames(x[0], x[1], rate));
    const mine = d(renderFxEvent(id, {}, 2 * barS, 33, rate));
    for (const other of ["fx-riser-revcrash", "fx-riser-synth"] as const) expect(mine).toBeLessThan(d(renderFxEvent(other, {}, 2 * barS, 33, rate)));
    expect(fxPreset(id).name).toBe("Built riser");
    const raw = { name: "x", part: "other", preset: id, macros: {}, pattern: { bars: 2, notes: [{ step: 0, midi: 33, dur: 32, vel: 1 }], built: r }, key: "A", scale: "minor", bpm: 124, source: null };
    const s = parseNewSound(JSON.parse(JSON.stringify(raw)));
    expect(s && "built" in s.pattern && s.pattern.built).toEqual(parseFxRecipe(r));
    expect(parseNewSound({ ...raw, pattern: { ...raw.pattern, built: undefined } })).toBeNull();
    const l = parseLibLoop(JSON.parse(JSON.stringify(libLoopFrom({ ...s!, id: "1", createdAt: "", updatedAt: "" } as never))))!;
    expect(renderLibPass(l, { key: "A", scale: "minor", bpm: 124 }).left.some((v) => Math.abs(v) > 0.005)).toBe(true);
  });
  it("hears a note gliding up into the join and builds it at its own pitch, and none in the chords alone", () => {
    const [sl, sr] = renderFxEvent("fx-riser-synth", { rise: 0.5, tone: 0.6, width: 0.3 }, 2 * barS, 33, rate), A = chords.left.slice(), B = chords.right.slice();
    for (let i = 0; i < sl.length && at + i < A.length; i++) { A[at + i] += sl[i]; B[at + i] += sr[i]; }
    const r = fxFromSong(A, B, rate, "riser", loopS, barS, loopS, -20)!;
    expect(r.bars).toBe(2);
    expect(r.tone!.hz).toBeGreaterThan(400); // it starts on A4, 440 Hz
    expect(r.tone!.hz).toBeLessThan(490);
    expect(r.tone!.oct).toBeGreaterThan(0.8);
    expect(r.tone!.oct).toBeLessThan(1.2);
    expect(parseFxRecipe(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(fxFromSong(chords.left, chords.right, rate, "riser", loopS, barS, loopS, -20)).toBeNull();
  });
});
