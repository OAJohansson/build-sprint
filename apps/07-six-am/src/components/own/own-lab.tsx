"use client";

// A song you own in the Lab (Phase 8 slice 3, H6; design round 6, 3.6): its map and parts come from
// this browser, so it opens at once with no Deck and no model run. If the browser cleared the parts,
// it says so and offers to split again from the kept copy.
// Graders: window.__sixamOwnOpen = { id, ms (from this view's start to the Lab), sincePageStartMs,
// modelRuns (window.__sixamModelRuns as the Lab opened) }.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LabView, type LabStart, type OwnedSong } from "@/components/lab/lab-view";
import { Notice } from "@/components/studio/unlock";
import { useAccessCode } from "@/lib/mentor/client";
import { splitAgain } from "@/lib/own/job";
import type { ModelRuns } from "@/lib/own/foreground";
import { openParts, readSongData, songById, sourceFile, type OwnSongData, type PartFile } from "@/lib/own/store";

declare global {
  interface Window { __sixamOwnOpen?: { id: string; ms: number; sincePageStartMs: number; modelRuns: ModelRuns } }
}

type State =
  | { is: "loading" }
  | { is: "splitting" }
  | { is: "gone"; canSplit: boolean }
  | { is: "ready"; data: OwnSongData; parts: Record<PartFile, File> };

export function OwnLab({ id, quiet, start }: { id: string; quiet: boolean; start?: LabStart }) {
  const router = useRouter();
  // The access code is only for the Mentor's notes and Make's saves; the song itself needs none.
  const [code] = useAccessCode();
  const [st, setSt] = useState<State>({ is: "loading" });

  useEffect(() => {
    let on = true;
    const t0 = performance.now();
    (async () => {
      const song = songById(id);
      if (song?.state === "splitting") { if (on) setSt({ is: "splitting" }); return; }
      const [data, parts] = await Promise.all([readSongData(id), openParts(id)]);
      if (!on) return;
      if (!data || !parts) { setSt({ is: "gone", canSplit: !!song && !!(await sourceFile(id)) }); return; }
      setSt({ is: "ready", data, parts });
      requestAnimationFrame(() => {
        window.__sixamOwnOpen = { id, ms: Math.round(performance.now() - t0), sincePageStartMs: Math.round(performance.now()), modelRuns: { separate: 0, drumSplit: 0, ears: 0, ...window.__sixamModelRuns } };
      });
    })();
    return () => { on = false; };
  }, [id]);

  const owned = useMemo((): OwnedSong | null => {
    if (st.is !== "ready") return null;
    const d = st.data;
    return { src: { id, rate: d.rate, frames: d.frames, parts: st.parts, method: d.drums.method, why: d.drums.why }, subLevels: d.drums.subLevels };
  }, [st, id]);

  if (st.is === "loading") return <Notice text="Opening your song…" />;
  if (st.is === "splitting") return <Notice text="This song is still splitting. It opens here once it's done." action={{ label: "Back to All tracks", onClick: () => router.push("/analyse") }} />;
  if (st.is === "gone") {
    return st.canSplit
      ? <Notice text="This song's parts are gone: the browser cleared them. Split it again from the copy kept here (a few minutes, once)." action={{ label: "Split again", onClick: () => { splitAgain(id); router.push("/analyse"); } }} />
      : <Notice text="This song is no longer kept on this computer. Add the file again on All tracks." action={{ label: "Go to All tracks", onClick: () => router.push("/analyse") }} />;
  }
  return <LabView map={st.data.map} analysis={st.data.analysis} code={code} quiet={quiet} start={start} owned={owned!} />;
}
