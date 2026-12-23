// Run from an app root: npx tsx e12_diff.mts <app root> <sandbox-sounds.json> <drum save body.json>; diff the JSON of the live and new trees.
// E12 diff: the same old-style inputs through the live (base) code and through 28c5951; prints JSON.
import { readFileSync } from "node:fs";
const ROOT = process.argv[2];
const { parseMap } = await import(`${ROOT}/src/lib/map/context.ts`);
const R = await import(`${ROOT}/src/lib/rebuild.ts`);
const { parseDoc } = await import(`${ROOT}/src/lib/tracks.ts`);
const { parseNewSound } = await import(`${ROOT}/src/lib/make/library.ts`);
const sounds = JSON.parse(readFileSync(process.argv[3], "utf8")).sounds;
const ones = (n: number, v = 1) => Array.from({ length: n }, () => v);
function map(id: string, bars: number, bpm: number, key: string, scale: string, secs: [string, number, number][], extra: Record<string, unknown> = {}) {
  const spb = (60 / bpm) * 4;
  return { version: 3, id, title: `t ${id}`, uploader: "u", durationSec: bars * spb, bpm, tempo: { earsBpm: bpm, refined: false, coherence: 0.9 }, key, scale, beatsPerBar: 4, originSec: 0.12,
    downbeat: { method: "bar-change", confidence: 0.8 }, bars, energy: Array.from({ length: bars }, (_, i) => 0.3 + 0.6 * ((i % 32) / 32)),
    layers: { kind: "estimate", method: "test", kick: Array.from({ length: bars }, (_, i) => (i % 32 < 8 ? 0 : 1)), bass: ones(bars), chords: Array.from({ length: bars }, (_, i) => (i % 16 < 4 ? 0.2 : 0.9)), hats: Array.from({ length: bars }, (_, i) => (i % 8 < 2 ? 0.1 : 0.8)), vocals: Array.from({ length: bars }, (_, i) => (i > bars / 2 ? 0.7 : 0)) },
    sections: secs.map(([label, a, b]) => ({ label, startBar: a, endBar: b, startSec: a * spb, endSec: b * spb })), heardSec: 30, coverage: 0.5, mappedAt: "2026-11-20T10:00:00.000Z", ...extra };
}
const maps = [
  map("https://soundcloud.com/test/song-1", 176, 118, "E", "minor", [["intro", 0, 112], ["build", 112, 128], ["drop", 128, 136], ["breakdown", 136, 144], ["drop", 144, 160], ["outro", 160, 176]]),
  map("https://soundcloud.com/test/song-2", 96, 125, "D", "major", [["intro", 0, 16], ["drop", 16, 48], ["breakdown", 48, 64], ["drop", 64, 96]], { chords: Array.from({ length: 12 }, (_, i) => ["Dm", "F", "C", null][i % 4]), partLevels: [ones(96, -12), ones(96, -14), ones(96, -10), ones(96, null as unknown as number)] }),
  map("https://soundcloud.com/test/song-3", 64, 122, "", "", [["drop", 0, 64]]),
  map("local:tgheer1", 16, 118, "E", "minor", [["drop", 0, 16]]),
  map("own:sb:abc", 48, 124, "A#", "major", [["intro", 0, 8], ["build", 8, 16], ["drop", 16, 40], ["outro", 40, 48]]),
  map("https://soundcloud.com/test/song-6", 600, 128, "F", "minor", [["intro", 0, 300], ["drop", 300, 600]]),
];
const out: Record<string, unknown> = {};
for (const m of maps) {
  const p = parseMap(m); const d = R.rebuildDoc(p ?? m);
  const hints = d?.rebuild ? d.rebuild.sections.map((s: unknown) => d.lanes.map((l: { id: string }) => R.slotHint(s, l.id))) : null;
  out[m.id] = { parsed: p, doc: d, reparsed: d ? parseDoc(JSON.parse(JSON.stringify(d))) : null, hints };
}
out.sounds = sounds.map((s: unknown) => parseNewSound(s));
out.drumSave = parseNewSound(JSON.parse(readFileSync(process.argv[4], "utf8")));
console.log(JSON.stringify(out));
