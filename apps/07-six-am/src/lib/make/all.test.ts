import { canSwap, swapParts } from "./all";
import { studioLevels } from "./all";
import { describe, expect, it } from "vitest";
import { rebuildDoc } from "@/lib/rebuild";
import { hasRoom, layOut, mixLayers } from "./all";
import type { LibrarySound } from "./library";

const sound = (id: string, part: string, preset: string, bars = 4) => ({ id, name: id, part, preset, macros: {}, pattern: { bars, notes: [{ step: 0, midi: 40, dur: 4, vel: 1 }] }, key: "G", scale: "minor", bpm: 124, source: null, tags: [], createdAt: "", updatedAt: "" }) as unknown as LibrarySound;
const doc = () => {
  const d = rebuildDoc({ id: "https://soundcloud.com/a/b", bpm: 124, key: "G", scale: "minor", bars: 48, originSec: 0, sections: [], energy: [], layers: {}, drumLevels: null } as never);
  const sec = (name: string, start: number, has: string[]) => ({ name, start, bars: 16, has });
  return { ...d, rebuild: { ...d.rebuild!, sections: [sec("Intro", 1, ["kick"]), sec("Build 1", 17, ["bass", "chords"]), sec("Drop 1", 33, ["kick", "bass", "chords"])] as never } };
};
const at = (d: { regions: { lane?: string; start: number; length: number }[] }, lane: string) => d.regions.filter((r) => r.lane === lane).map((r) => [r.start, r.length]);

describe("everything built, over the whole song", () => {
  it("puts each part where the map hears its layer, and the riser before the drop", () => {
    const { doc: d, filled } = layOut(doc(), [sound("k", "drums", "kick-909-round"), sound("b", "bass", "round-sub"), sound("c", "other", "chords-stab"), sound("l", "other", "lead-pluck"), sound("r", "other", "fx-riser-noise", 2)]);
    expect(at(d, "bass")).toEqual([[17, 16], [33, 16]]);
    expect(at(d, "chords")).toEqual([[17, 16], [33, 16]]);
    expect(at(d, "lead")).toEqual([[17, 16], [33, 16]]);
    expect(at(d, "fx")).toEqual([[31, 2]]);
    expect(filled).toBe(d.regions.length);
  });
  it("always gives the section it was built in, and its siblings, the part", () => {
    const { doc: d } = layOut(doc(), [sound("k", "drums", "kick-909-round")], 20);
    expect(at(d, "kick")).toEqual([[1, 16], [17, 16], [33, 16]]);
  });
  it("never touches a slot that is filled or left empty on purpose", () => {
    const first = layOut(doc(), [sound("b", "bass", "round-sub")]).doc, left = { ...first, rebuild: { ...first.rebuild!, left: ["1:chords"] } };
    const again = layOut(left, [sound("b2", "bass", "organ-house"), sound("c", "other", "chords-stab")]);
    expect(at(again.doc, "bass")).toEqual([[17, 16], [33, 16]]);
    expect(again.doc.regions.filter((r) => r.lane === "bass").map((r) => r.id)).toEqual(first.regions.map((r) => r.id));
    expect(at(again.doc, "chords")).toEqual([[33, 16]]);
  });
  it("adds the layers, each at its own level", () => {
    const one = Float32Array.of(0.5, 0.5, 0), m = mixLayers([{ left: one, right: one }, { left: one, right: one, gainDb: -6.0206 }], 3);
    expect([...m.left].map((v) => Math.round(v * 100) / 100)).toEqual([0.75, 0.75, 0]);
  });
  it("never lays a part over a block that runs on from an earlier section", () => {
    const d0 = doc(), kick = d0.sounds?.[0];
    const long = { ...d0, regions: [{ id: "own", loopId: kick?.id ?? "x", track: "drums" as const, lane: "kick" as const, start: 1, length: 48 }] };
    expect(layOut(long as never, [sound("k", "drums", "kick-909-round")], 20).filled).toBe(0);
  });
  it("knows when a part has nowhere left to go", () => {
    const row = { part: "drums" as const, preset: "kick-909-round" };
    expect(hasRoom(doc(), row, 20)).toBe(true);
    expect(hasRoom(layOut(doc(), [sound("k", "drums", "kick-909-round")], 20).doc, row, 20)).toBe(false);
  });
});

describe("the song's balance in the Studio", () => {
  it("keeps every part as far from the kick as it was heard", () => {
    expect(studioLevels([{ name: "bass", db: -20 }, { name: "kick", db: -16 }, { name: "claps", db: -35 }, { name: "riser" }])).toEqual([-25, -21, -40, undefined]);
    expect(studioLevels([{ name: "chords", db: -20 }])).toEqual([undefined]);
  });
});


describe("building a song again", () => {
  it("puts the new sound in every slot the old one had, and leaves what the owner placed", () => {
    const first = layOut(doc(), [{ ...sound("k", "drums", "kick-909-round"), level: -21 }], 20).doc, again = { ...sound("k2", "drums", "kick-808-boom"), level: -20 };
    expect(canSwap(first, again)).toBe(true);
    const { doc: next, swapped } = swapParts(first, [again]);
    expect(swapped).toBe(1);
    expect(next.regions).toEqual(first.regions);
    expect(next.sounds!.map((x) => (x.source === "lib" ? [x.preset, x.level] : null))).toEqual([["kick-808-boom", -20]]);
    expect(canSwap(layOut(doc(), [sound("own", "drums", "kick-909-round")], 20).doc, again)).toBe(false);
  });
});
