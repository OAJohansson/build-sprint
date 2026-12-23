/// <reference lib="webworker" />
// Melody & FX listening aids (Phase 8 slice 2, H3): the looped "other" part in, its seven aid parts
// out (Held, Struck, Centre, Wide, Low, Mid, High), off the main thread so the loop never stutters.
// Rights (C2): the part comes in for one call, is zeroed here after, and goes back only as its aid
// parts (transferred); nothing is stored, recorded or sent.
import { AID_PARTS, AIDS, PARTS_OF, bands3, centreWide, heldStruck, levelDb, sumErrorDb, type Aid, type AidPart } from "./aids";

export type AidsReq = { type: "split"; id: number; left: Float32Array; right: Float32Array; rate: number } | { type: "cancel"; id: number };
export type AidsRes =
  | { type: "progress"; id: number; x: number }
  | {
    type: "parts"; id: number;
    /** Per AID_PARTS order, left then right: held L, held R, struck L, … high R. */
    parts: Float32Array<ArrayBuffer>[];
    /** Each aid part's level against the "other" part (dB). */
    levelsDb: Record<AidPart, number>;
    /** Each aid's parts summed against the "other" part (dB re the part; −120 = exact). */
    sumDb: Record<Aid, number>;
    ms: number;
  }
  | { type: "error"; id: number; message: string };

const post = (m: AidsRes, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);
const cancelled = new Set<number>();

self.onmessage = (e: MessageEvent<AidsReq>) => {
  const m = e.data;
  if (m.type === "cancel") { cancelled.add(m.id); return; }
  const t0 = performance.now();
  try {
    const { left, right, rate, id } = m;
    if (cancelled.has(id)) return;
    const hs = heldStruck(left, right, (x) => post({ type: "progress", id, x: x * 0.8 }));
    if (cancelled.has(id)) return;
    const ms2 = centreWide(left, right);
    const b3 = bands3(left, right, rate);
    post({ type: "progress", id, x: 0.95 });
    const byPart: Record<AidPart, Float32Array<ArrayBuffer>[]> = { held: hs[0], struck: hs[1], centre: ms2[0], wide: ms2[1], low: b3[0], mid: b3[1], high: b3[2] };
    const whole = levelDb([left, right]);
    const levelsDb = Object.fromEntries(AID_PARTS.map((p) => [p, Math.round((levelDb(byPart[p]) - whole) * 10) / 10])) as Record<AidPart, number>;
    const sumDb = Object.fromEntries(AIDS.map((a) => [a, Math.round(sumErrorDb([left, right], PARTS_OF[a].map((p) => byPart[p])) * 10) / 10])) as Record<Aid, number>;
    left.fill(0); right.fill(0); // C2: the copy of the part is dropped here
    if (cancelled.has(id)) { AID_PARTS.forEach((p) => byPart[p].forEach((a) => a.fill(0))); return; }
    const parts = AID_PARTS.flatMap((p) => byPart[p]);
    post({ type: "parts", id, parts, levelsDb, sumDb, ms: Math.round(performance.now() - t0) }, parts.map((a) => a.buffer));
  } catch (err) {
    m.left.fill(0); m.right.fill(0);
    post({ type: "error", id: m.id, message: String((err as Error)?.message ?? err) });
  }
};
