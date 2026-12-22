// Built drum sounds in this browser: a recipe is rendered once into the sample store (kit-samples.ts),
// where the kit's player finds it like any recording. parseBuilt keeps only numbers in range.
import { HIT_BANDS, HIT_MS, TONE_MS, renderHit, type BuiltHit, type HitRecipe } from "./built-hit";
import { altId, hash8 } from "./built-ids";
import { hasKitSample, setKitSample } from "./kit-samples";
import type { P7Row } from "./kit-p7";

const recipes = new Map<string, BuiltHit>();
export const builtRecipe = (id: string): BuiltHit | null => recipes.get(id) ?? null;
export const builtIdFor = (row: P7Row, b: BuiltHit) => `${row}-built-${hash8([b.main, b.alt])}` as const;

/** Makes `id` playable from its recipe. */
export function registerBuilt(id: string, b: BuiltHit): void {
  recipes.set(id, b);
  if (hasKitSample(id)) return;
  setKitSample(id, renderHit(b.main), 44100);
  if (b.alt) setKitSample(altId(id), renderHit(b.alt), 44100);
}

const nums = (v: unknown, n: number, lo: number, hi: number): number[] | null =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi) ? (v as number[]) : null;
function parseRecipe(v: unknown): HitRecipe | null {
  const o = (v ?? {}) as Record<string, unknown>;
  if (o.v !== 1 || typeof o.ms !== "number" || !(o.ms >= 10 && o.ms <= 1000) || !Array.isArray(o.noise) || o.noise.length !== HIT_BANDS) return null;
  const noise = o.noise.map((r) => nums(r, HIT_MS.length, -200, 20));
  if (noise.some((r) => !r)) return null;
  let tone: HitRecipe["tone"] = null;
  if (o.tone) {
    const t = o.tone as Record<string, unknown>, turns = nums(t.turns, TONE_MS.length, -2000, 2000), level = nums(t.level, TONE_MS.length, 0, 8);
    if (!turns || !level) return null;
    tone = { turns, level };
  }
  return { v: 1, tone, noise: noise as number[][], ms: o.ms };
}
/** A saved recipe we can trust (numbers in range, nothing else), or null. */
export function parseBuilt(v: unknown): BuiltHit | null {
  const o = (v ?? {}) as Record<string, unknown>, main = parseRecipe(o.main);
  if (!main) return null;
  return { main, alt: o.alt ? parseRecipe(o.alt) : null, hits: typeof o.hits === "number" ? o.hits : 0, alike: typeof o.alike === "number" ? o.alike : 0 };
}
