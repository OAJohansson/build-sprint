import { describe, expect, it } from "vitest";
import { buildHit, heardDistance, hitLevels, renderHit, trueStart } from "./built-hit";

const RATE = 44100;
/** Eight kicks (a falling sine) with a short click, or hats (a noise burst), half a second apart. */
function loop(kind: "kick" | "hat") {
  const x = new Float32Array(RATE * 5), starts: number[] = [];
  let s = 7;
  for (let k = 0; k < 8; k++) {
    const a = Math.round((0.2 + k * 0.5) * RATE);
    starts.push(a - 60); // read a little early, as the drum reader does
    let ph = 0;
    for (let i = 0; i < RATE * 0.3; i++) {
      const t = i / RATE;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const n = (s / 2 ** 31 - 1) * 0.5;
      ph += (50 + 150 * Math.exp(-t / 0.015)) / RATE;
      x[a + i] += kind === "kick" ? 0.7 * Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.09) + n * 0.4 * Math.exp(-t / 0.002) : n * Math.exp(-t / 0.03);
    }
  }
  return { x, starts };
}

describe("built drum sounds", () => {
  for (const kind of ["kick", "hat"] as const) it(`rebuilds a ${kind} close to the original, and hears it when the highs are gone`, () => {
    const { x, starts } = loop(kind);
    const b = buildHit(x, starts, { pitched: kind === "kick" })!;
    expect(!!b.main.tone).toBe(kind === "kick");
    const orig = hitLevels(x, starts[2] + trueStart(x, starts)), y = renderHit(b.main);
    const near = heardDistance(orig, hitLevels(y), b.main.ms);
    let l = 0;
    const dull = heardDistance(orig, hitLevels(y.map((v) => (l += 0.1 * (v - l)))), b.main.ms);
    expect(near).toBeLessThan(4);
    expect(dull).toBeGreaterThan(near * 1.8);
  });
  it("renders the same sound every time, and nothing from no hits", () => {
    const { x, starts } = loop("hat");
    const b = buildHit(x, starts, { pitched: false })!;
    expect(Array.from(renderHit(b.main).slice(0, 50))).toEqual(Array.from(renderHit(b.main).slice(0, 50)));
    expect(buildHit(x, [], { pitched: true })).toBeNull();
  });
});
