import { describe, expect, it } from "vitest";
import { HEARD_RATE, HeardRecorder, HeardSong, Resampler, TILE, TILE_STEP, dropHeardUnless, heardFor, keepHeard, tileOf } from "./heard";
import type { Separator } from "./separator-client";

const sine = (n: number, hz: number, rate: number) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
/** Pushed in the capture's 128-sample blocks, as the worklet sends them. */
const resample = (x: Float32Array, rate: number) => {
  const r = new Resampler(rate), out: number[] = [];
  for (let i = 0; i < x.length; i += 128) out.push(...r.push(x.subarray(i, i + 128)));
  out.push(...r.flush());
  return out;
};
const passthrough = { loaded: Promise.resolve({}), separate: async (l: Float32Array, r: Float32Array, from: number, n: number) => ({ parts: [l, r, l, r, l, r, l, r].map((a) => a.slice(from, from + n)) }) } as unknown as Separator;

describe("Resampler", () => {
  for (const rate of [48000, 44100, 96000]) {
    it(`keeps a 1 kHz and a 15 kHz tone in place from ${rate} Hz`, () => {
      for (const hz of [1000, 15000]) {
        const out = resample(sine(rate / 2, hz, rate), rate);
        expect(Math.abs(out.length - HEARD_RATE / 2)).toBeLessThan(3);
        let worst = 0;
        for (let i = 200; i < out.length - 200; i++) worst = Math.max(worst, Math.abs(out[i] - Math.sin((2 * Math.PI * hz * i) / HEARD_RATE)));
        expect(worst).toBeLessThan(0.01);
      }
    });
  }
});

describe("HeardRecorder", () => {
  it("lays the capture out on track time, over a stall", async () => {
    const rec = new HeardRecorder(HEARD_RATE), x = new Float32Array(3 * HEARD_RATE);
    x[HEARD_RATE / 2] = 1; // heard at 0.5 s
    x[2 * HEARD_RATE] = 0.5; // heard at 2 s, after the player skipped 0.4 s ahead
    for (let i = 0; i < x.length; i += 128) rec.push(x.subarray(i, i + 128), x.subarray(i, i + 128));
    const song = rec.finish([{ from: 0, offset: 0.1 }, { from: 1, offset: 0.5 }], 4);
    expect(song.frames).toBe(4 * HEARD_RATE);
    const [l] = await song.tile(0, passthrough);
    expect(l[Math.round(0.6 * HEARD_RATE)]).toBeCloseTo(1, 2);
    expect(l[Math.round(2.5 * HEARD_RATE)]).toBeCloseTo(0.5, 2);
  });
});

describe("HeardSong", () => {
  it("splits each piece once, joins line up, silence skips the splitter", async () => {
    const n = 2 * TILE, x = sine(n, 100, HEARD_RATE), song = new HeardSong(x, x.slice());
    let runs = 0;
    const sep = { ...passthrough, separate: (...a: Parameters<Separator["separate"]>) => { runs++; return passthrough.separate(...a); } } as unknown as Separator;
    const [a, b] = await Promise.all([song.tile(0, sep), song.tile(1, sep)]);
    await song.tile(1, sep);
    expect(runs).toBe(2);
    expect(b[0][5]).toBeCloseTo(a[0][TILE_STEP + 5], 5);
    await song.tile(9, sep); // past the end
    expect(runs).toBe(2);
    expect(tileOf(TILE_STEP - 1)).toBe(0);
    expect(tileOf(TILE_STEP)).toBe(1);
  });

  it("holds one song, and lets go when another opens", async () => {
    const a = new HeardSong(new Float32Array(10), new Float32Array(10)), b = new HeardSong(new Float32Array(10), new Float32Array(10));
    keepHeard(["a", "https://a"], a);
    dropHeardUnless("https://a");
    expect(heardFor("a")).toBe(a);
    keepHeard(["b"], b);
    expect(a.dropped).toBe(true);
    dropHeardUnless("c", undefined);
    expect(b.dropped).toBe(true);
    expect(heardFor("b")).toBeNull();
    await expect(a.tile(0, passthrough)).rejects.toThrow();
  });
});
