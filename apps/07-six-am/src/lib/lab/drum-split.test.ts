// The unsure rule (H5) on made-up envelopes: a clean kit is sure, a part copying a louder part's
// hits is "leak", a near-silent part is "quiet", silence is quiet everywhere. Plus the sentence.
import { describe, expect, it } from "vitest";
import { lowShare, unsureParts, unsureText, type DrumSub } from "./drum-split";

const FRAMES = 256;
/** An energy envelope with a hit every `every` frames starting at `at`, of energy `e`. */
function hits(every: number, at: number, e: number) {
  const out = new Float32Array(FRAMES).fill(1e-8);
  for (let i = at; i < FRAMES; i += every) { out[i] = e; out[i + 1] = e / 4; }
  return out;
}
const total = (env: Record<DrumSub, Float32Array>) => env.kick.map((_, i) => env.kick[i] + env.claps[i] + env.hats[i]);

describe("unsureParts", () => {
  it("a clean kit (kick on beats, claps on 2 and 4, hats off-beat) is sure everywhere", () => {
    const env = { kick: hits(16, 0, 1), claps: hits(32, 16, 0.6), hats: hits(16, 8, 0.3) };
    expect(unsureParts(env, total(env))).toEqual({ kick: null, claps: null, hats: null });
  });

  it("claps that copy the kick on every beat are unsure, with the kick leaking in; the kick stays sure", () => {
    const kick = hits(16, 0, 1);
    const claps = kick.map((v) => v * 0.3);
    const env = { kick, claps, hats: hits(16, 8, 0.3) };
    const u = unsureParts(env, total(env));
    expect(u.claps).toEqual({ quiet: false, leakFrom: "kick", muddy: false });
    expect(u.kick).toBeNull();
  });

  it("a part under −18 dB of the drums is quiet", () => {
    const env = { kick: hits(16, 0, 1), claps: hits(32, 16, 0.001), hats: hits(16, 8, 0.3) };
    const u = unsureParts(env, total(env));
    expect(u.claps?.quiet).toBe(true);
    expect(u.hats).toBeNull();
  });

  it("silent drums: every part is quiet (edge: empty loop)", () => {
    const z = new Float32Array(FRAMES);
    const u = unsureParts({ kick: z, claps: z, hats: z }, z);
    expect(u.kick?.quiet && u.claps?.quiet && u.hats?.quiet).toBe(true);
  });
});

describe("unsureParts, spectral check (muddy)", () => {
  const env = { kick: hits(16, 0, 1), claps: hits(32, 16, 0.6), hats: hits(16, 8, 0.3) };
  it("hats with more than 10 % below 2 kHz, claps with more than 25 % below 1 kHz, are unsure", () => {
    const u = unsureParts(env, total(env), { hats: 0.15, claps: 0.34 });
    expect(u.hats).toEqual({ quiet: false, leakFrom: null, muddy: true });
    expect(u.claps?.muddy).toBe(true);
    expect(u.kick).toBeNull();
  });
  it("the graded passing loops' shares stay sure (hats 3 %, claps 14 %); edge: exactly at the limit is sure", () => {
    expect(unsureParts(env, total(env), { hats: 0.03, claps: 0.14 })).toEqual({ kick: null, claps: null, hats: null });
    expect(unsureParts(env, total(env), { hats: 0.1, claps: 0.25 }).hats).toBeNull();
  });
  it("lowShare: a 60 Hz sine is all low, an 8 kHz sine none of it", () => {
    const n = 44100, lo = new Float32Array(n), hi = new Float32Array(n);
    for (let i = 0; i < n; i++) { lo[i] = Math.sin((2 * Math.PI * 60 * i) / 44100); hi[i] = Math.sin((2 * Math.PI * 8000 * i) / 44100); }
    expect(lowShare(lo, lo, 44100, 1000)).toBeGreaterThan(0.95);
    expect(lowShare(hi, hi, 44100, 1000)).toBeLessThan(0.01);
  });
});

describe("unsureText", () => {
  it("says what is wrong in plain words", () => {
    expect(unsureText("claps", { quiet: true, leakFrom: "hats" })).toBe("The claps are quiet here and the hats leak in.");
    expect(unsureText("claps", { quiet: false, leakFrom: "kick" })).toBe("The kick leaks in.");
    expect(unsureText("kick", { quiet: true, leakFrom: null })).toBe("The kick is quiet here.");
    expect(unsureText("hats", { quiet: false, leakFrom: null, muddy: true })).toMatch(/^Much of this sits lower than hats/);
  });
});
