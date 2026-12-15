"use client";

// The real Lab on a local test loop (Phase 8 slice 1 graders): a made-up 16-bar map, and Play loads
// the loop's mix (and optionally the spike's drums part) into memory instead of opening the Deck.
import { useEffect, useMemo } from "react";
import { LabView, type LabStart, type LocalLoop } from "@/components/lab/lab-view";
import { readWav } from "@/lib/lab/drumsep-dsp";
import { MAP_VERSION, type TrackMap } from "@/lib/map/types";

const FILE = "/dev/drumsep-spike/file";

declare global { interface Window { __drumsApart?: { e4: () => Promise<Record<string, number | null> | null> } } }

/** E4: the spike's ONNX-CPU fp32 reference parts (out/<loop>/A/mdx23c_ort), grouped as the app groups them. */
async function refs(loop: string) {
  const one = (p: string) => wav(`${FILE}/out/${loop}/A/mdx23c_ort/${p}.wav`);
  // Hats & shakers = hh + ride + crash (toms are in the hidden rest, as in the app).
  const [kick, snare, hh, ride, crash] = await Promise.all(["kick", "snare", "hh", "ride", "crash"].map(one));
  const hats = [0, 1].map((c) => { const a = new Float32Array(hh[c].length); for (const x of [hh, ride, crash]) for (let i = 0; i < a.length; i++) a[i] += x[c][i]; return a; });
  return { kick, claps: snare, hats };
}

async function wav(url: string) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const w = readWav(await r.arrayBuffer());
  if (w.sr !== 44100) throw new Error(`${url}: ${w.sr} Hz, expected 44100`);
  return w.ch;
}

/**
 * U12-1 (graders exercise Save here): each test song's key, as Six AM's Ears read the full songs made
 * from the same multitracks (sandbox files: Night Drive = tgheer, Sunday Riesling, Chardonnay Sketch).
 * Estimates, like any song's key; `&key=E minor` (or "none") overrides.
 */
const SONG_KEYS: Record<string, { key: string; scale: "major" | "minor" }> = {
  tgheer: { key: "E", scale: "minor" }, riesling: { key: "D", scale: "major" }, chardonnay: { key: "A#", scale: "major" },
};
const songOf = (loop: string) => loop.replace(/\d+$/, "");

export function DrumsApartDev({ loop, song, bpm, lenS, spikeDrums, rough, quiet, pad = 0, start, keyParam }: { loop: string; song: string; bpm: number; lenS: number; spikeDrums: boolean; rough: boolean; quiet: boolean; pad?: number; start?: LabStart; keyParam?: string }) {
  const map = useMemo((): TrackMap => {
    const m = keyParam?.match(/^([A-G][#b]?) (major|minor)$/);
    const k = keyParam === "none" ? { key: "", scale: "" } : m ? { key: m[1], scale: m[2] } : SONG_KEYS[songOf(loop)] ?? { key: "", scale: "" };
    const bars = 16 + pad, ones = Array.from({ length: bars }, () => 1), endSec = (lenS * bars) / 16;
    return {
      version: MAP_VERSION, id: `local:${loop}${spikeDrums ? ":spike-drums" : ""}`, title: `Test loop: ${song} (${loop})`, uploader: "Cambridge-MT, sandbox",
      durationSec: endSec, bpm, tempo: { earsBpm: bpm, refined: false, coherence: 1 }, key: k.key, scale: k.scale, beatsPerBar: 4, originSec: 0,
      downbeat: { method: "bar-change", confidence: 1 }, bars, energy: ones.map(() => 0.8),
      layers: { kind: "estimate", method: "test loop: every layer on", kick: ones, bass: ones, chords: ones, hats: ones, vocals: ones.map(() => 0) },
      sections: [{ label: "drop", startBar: 0, endBar: 16, startSec: 0, endSec: lenS }, ...(pad ? [{ label: "outro" as const, startBar: 16, endBar: bars, startSec: lenS, endSec }] : [])], heardSec: 0, coverage: 0, mappedAt: new Date(0).toISOString(),
    };
  }, [loop, song, bpm, lenS, spikeDrums, pad, keyParam]);
  const local = useMemo((): LocalLoop => ({
    load: async () => {
      const [mix, drums] = await Promise.all([wav(`${FILE}/data/${loop}/mix.wav`), spikeDrums ? wav(`${FILE}/out/${loop}/htdemucs_drums.wav`) : Promise.resolve(undefined)]);
      return { mix, drums };
    },
  }), [loop, spikeDrums]);
  // E4 needs the same input as the reference: open with &drums=spike, wait for the split, then call it.
  useEffect(() => {
    window.__drumsApart = { e4: async () => (spikeDrums && window.__sixamLab?.refCheck ? window.__sixamLab.refCheck(await refs(loop)) : null) };
    return () => { delete window.__drumsApart; };
  }, [loop, spikeDrums]);
  return <LabView map={map} analysis={null} code="" quiet={quiet} local={local} roughSplit={rough} start={start} />;
}
