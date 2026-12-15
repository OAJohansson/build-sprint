import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DrumsApartDev } from "./dev";

// Phase 8 slice 1 graders' sandbox: the real Lab (Listen and Make) on a local 16-bar test loop from
// the Cambridge-MT multitracks in ~/sixam-spike (SPIKE_DIR), with no SoundCloud, no Deck, no access
// code and nothing saved to the owner's data. Dev only, or a local `next start` with
// SIXAM_LOCAL_FILES=1; 404 on Vercel. Query:
//   ?loop=tgheer1|tgheer2|riesling1|riesling2|chardonnay1   (data/<loop>/mix.wav, 16 bars)
//   &drums=spike   use the spike's own htdemucs drums (out/<loop>/htdemucs_drums.wav) as the drums
//                  part, the input of the ONNX-CPU reference (E4); default: the app's htdemucs
//   &split=rough   the no-WebGPU fallback (E11): bands, and the drum model is never fetched
//   &quiet=1       no sound out (levels and probe still work)
//   &mode=make&make=drums|melody|fx   open in Make on that family (bass: &mode=make alone)
// Slice 2 (H3): the Melody & FX listening aids are made as soon as the loop is in memory; hooks
// __sixamLab.aids() and __sixamLab.aidsDo.aid("held"|"stereo"|"bands") / .view("whole"|"held"|…).
//   &key=E minor   the loop's key (default: its song's key as Ears read it; "none" = no key, Save says why)
//   &pad=8         8 more bars on the map after the loop (no audio there), to see the sub-lanes'
//                  "not split here" outline outside the loop; don't seek there (there's no Deck)
export const metadata: Metadata = { title: "Six AM · Drums apart (test loop)" };

type LoopInfo = { bpm: number; len_s: number; song: string };

export default async function Page(props: PageProps<"/dev/drums-apart">) {
  await connection(); // decided per request (SIXAM_LOCAL_FILES is read at runtime), never prerendered
  if (process.env.NODE_ENV === "production" && process.env.SIXAM_LOCAL_FILES !== "1") notFound();
  const q = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const base = process.env.SPIKE_DIR || path.join(os.homedir(), "sixam-spike");
  const loops = JSON.parse(await readFile(path.join(base, "data", "loops.json"), "utf8").catch(() => "{}")) as Record<string, LoopInfo>;
  const names = Object.keys(loops);
  const loop = one(q.loop) ?? names[0];
  const info = loop ? loops[loop] : undefined;
  if (!loop || !info || !/^[a-z0-9_]+$/.test(loop)) {
    return <p style={{ padding: 24, fontFamily: "monospace" }}>No test loop. Expected {path.join(base, "data", "loops.json")} with one of: {names.join(", ") || "none"}.</p>;
  }
  return (
    <DrumsApartDev loop={loop} song={info.song} bpm={info.bpm} lenS={info.len_s}
      spikeDrums={one(q.drums) === "spike"} pad={Math.max(0, Math.min(32, Number(one(q.pad)) || 0))} rough={one(q.split) === "rough"} quiet={one(q.quiet) === "1"} keyParam={one(q.key)} start={{ mode: one(q.mode), make: one(q.make) }} />
  );
}
