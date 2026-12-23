"use client";

// Make, All (night plan, step 8): every layer of the loop built one after another, played together against
// the original's layers, then laid out over the whole song in the Studio. The layers' own tabs do the work
// (their models read, build and render while `prepare` is on); this only mixes what they made.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { LabTransport, LoopState } from "@/lib/lab/transport";
import { canSwap, hasRoom, mixLayers, studioLevels, type BuiltPart, type LayerOut } from "@/lib/make/all";
import type { LibrarySound } from "@/lib/make/library";
import { loopScore } from "@/lib/make/heard";
import { MakeClient } from "@/lib/make/make-client";
import { api } from "@/lib/api";
import { layOutRebuild, openRebuild } from "@/lib/rebuild-open";
import { BLabel, InHead } from "./ab-slot";
import { Guide } from "./guide";
import s from "./lab.module.css";
import a from "./all.module.css";

export type AllId = "bass" | "drums" | "melody" | "fx";
export type AllLayer = {
  id: AllId; name: string; color: string; out: LayerOut | null;
  /** waiting for the layers before it, being built, ready, or nothing heard to build. */
  state: "waiting" | "working" | "ready" | "none";
  /** What plays, in a few words, or why there is nothing. */
  note: string;
  /** What it's made of; `save` puts one in the library, null when it couldn't. */
  rows: { name: string; part: LibrarySound["part"]; preset: string; /** Its level in Mine (dB), when known. */ db: () => number | undefined; save: () => Promise<LibrarySound | null> }[];
};
type AllOpts = { tr: RefObject<LabTransport | null>; active: boolean; loop: LoopState | null; loopKey: string | null; code: string; mapId: string; /** The bar the loop starts on. */ from: number | null; layers: AllLayer[] };

export function useAll(o: AllOpts) {
  const { tr } = o;
  const client = useRef<MakeClient | null>(null);
  useEffect(() => () => { client.current?.stop(); client.current = null; }, []);
  const [ab, setAb] = useState<"a" | "b">("b");
  const [vocals, setVocals] = useState(false);
  const [muted, setMuted] = useState<AllId[]>([]);
  const [mineS, setMine] = useState<{ key: string; loopKey: string; distance: number } | null>(null);
  const [lay, setLay] = useState<{ state: "idle" | "saving" | "error" | "built"; text?: string; /** Some slots are still empty. */ room?: boolean }>({ state: "idle" });
  const playing = o.layers.filter((x) => x.state === "ready" && x.out && !muted.includes(x.id));
  const key = playing.length && o.loopKey ? `${o.loopKey}|${playing.map((x) => `${x.id}:${x.out!.key}`).join("|")}` : null;
  const mine = key && mineS && mineS.loopKey === o.loopKey ? mineS : null;
  const busy = o.layers.some((x) => x.state === "waiting" || x.state === "working");
  const playingRef = useRef(playing), nowRef = useRef<string | null>(null), silent = useRef(false);
  useEffect(() => { playingRef.current = playing; nowRef.current = o.active ? o.loopKey : null; });
  // Every layer turned off: B is silent too, not the last mix.
  const allOff = !key && !!o.loopKey && muted.length > 0 && o.layers.some((x) => x.state === "ready");
  useEffect(() => {
    const p = allOff && o.active ? tr.current?.loopPart(0) : null;
    if (p) tr.current?.setMine({ left: new Float32Array(p.left.length), right: new Float32Array(p.left.length), rate: p.rate }, "all");
    if (p) silent.current = true;
  }, [allOff, o.active, tr]);

  useEffect(() => {
    if (!o.active || !key || !o.loopKey || (key === mineS?.key && !silent.current && tr.current?.mineOwner === "all")) return;
    const loopKey = o.loopKey;
    const t = setTimeout(() => {
      const on = playingRef.current, parts = [0, 1, 2].map((p) => tr.current?.loopPart(p) ?? null);
      if (parts.some((p) => !p) || !on.length) return;
      // A is the original's layers without its vocals: Six AM can't make those yet. A muted layer is left out of both.
      const part = { drums: 0, bass: 1, melody: 2 } as const, wants = (["drums", "bass", "melody"] as const).filter((id) => !muted.includes(id)).map((id) => parts[part[id]]!);
      const n = parts[0]!.left.length, orig = mixLayers(wants, n), mix = mixLayers(on.map((x) => x.out!), n);
      (client.current ??= new MakeClient()).allMix({ origL: orig.left, origR: orig.right, left: mix.left, right: mix.right, rate: parts[0]!.rate }).then(({ res, stale }) => {
        // Another layer's tab or another loop may be open by now: B is theirs then.
        if (stale || nowRef.current !== loopKey || !playingRef.current.length) return;
        console.info(`[make] all layers mixed in ${res.ms} ms (${on.map((x) => x.id).join(", ")}): distance ${res.distance}`);
        silent.current = false;
        tr.current?.setMine(res, "all");
        setMine({ key, loopKey, distance: res.distance });
      }, (e) => console.warn("[make] mixing the layers failed", e));
    }, 80);
    return () => clearTimeout(t);
  }, [o.active, key, o.loopKey, mineS?.key, muted, tr]);

  const router = useRouter();
  /** A song built before asks first: put these in place of the earlier ones, or only fill what is empty. */
  const layOut = async (how: "ask" | "replace" | "fill" = "ask") => {
    setLay({ state: "saving" });
    try {
      const from = o.from ?? undefined, rows = o.layers.filter((x) => x.state === "ready" && !muted.includes(x.id)).flatMap((x) => x.rows);
      if (!rows.length) throw new Error("There is nothing to save yet.");
      const song = await openRebuild(api(o.code), o.code, o.mapId);
      if (!song) throw new Error("This song isn't mapped yet, so there is nothing to lay the parts out on.");
      // Only what still has an empty slot is saved, so pressing this again leaves no copies in the library.
      const room = rows.filter((x) => hasRoom(song.doc, x, from)), swap = rows.filter((x) => canSwap(song.doc, x));
      if (how === "ask" && swap.length) { setLay({ state: "built", room: room.length > 0 }); return; }
      const open = how === "replace" ? rows.filter((x) => room.includes(x) || swap.includes(x)) : room;
      if (!open.length) throw new Error("These parts are already in the song. To replace one, clear its slot in the Studio first.");
      const parts: BuiltPart[] = [], lost: string[] = [], levels = studioLevels(rows.map((x) => ({ name: x.name, db: x.db() })));
      for (const x of open) { const snd = await x.save(); if (snd) parts.push({ ...snd, level: levels[rows.indexOf(x)] }); else lost.push(x.name); }
      if (lost.length) throw new Error(`Couldn't save the ${lost.join(", ")}, so nothing was laid out yet. Try again.`);
      await layOutRebuild(o.code, o.mapId, parts, from, how === "replace");
      router.push(`/?rebuild=${encodeURIComponent(o.mapId)}`); // client-side: the heard song stays in memory (L344)
    } catch (e) {
      setLay({ state: "error", text: e instanceof Error ? e.message : "Couldn't lay it out. Try again." });
    }
  };

  return {
    ab, setAb, vocals, setVocals, muted, busy, lay, layOut, keep: () => setLay({ state: "idle" }),
    layers: o.layers, mineAny: !!mine, score: mine ? loopScore(mine.distance) : null,
    toggle: (id: AllId) => setMuted((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id])),
    debug: () => ({ ab, muted, busy, distance: mine?.distance ?? null, score: mine ? loopScore(mine.distance) : null, layers: o.layers.map((x) => ({ id: x.id, state: x.state, note: x.note })), lay }),
  };
}
export type AllModel = ReturnType<typeof useAll>;

const WORD = { waiting: "Next", working: "Building…", ready: "", none: "" } as const;

export function AllMiddle({ m, loop, playing, onOpen }: { m: AllModel; loop: LoopState | null; playing: boolean; onOpen: (id: AllId) => void }) {
  const filling = !!loop && loop.state !== "memory";
  return (
    <>
      <ul className={a.rows} aria-label="The layers Six AM builds">
        {m.layers.map((x) => {
          const off = m.muted.includes(x.id);
          return (
            <li key={x.id} data-off={off || x.state === "none" ? "" : undefined}>
              <i style={{ background: x.color }} aria-hidden />
              <b>{x.name}</b>
              <span className={a.note} role="status">{filling ? (playing || loop.auto ? "Waiting for the loop" : "Press Play to fill the loop") : WORD[x.state] || x.note}</span>
              {x.state === "ready" && <button type="button" className={s.ghost} aria-pressed={!off} onClick={() => m.toggle(x.id)} title={off ? `Bring the ${x.name.toLowerCase()} back in both A and B` : `Leave the ${x.name.toLowerCase()} out of both A and B`}>{off ? "Off" : "On"}</button>}
              <button type="button" className={s.ghost} onClick={() => onOpen(x.id)}>Adjust</button>
            </li>
          );
        })}
      </ul>
      <Guide />
      <div className={s.grow} />
      <div className={`${s.checkRow} ${s.drCheck}`}>
        <InHead>
          <div className={s.ab} role="group" aria-label="Compare at the same loudness">
            <button aria-pressed={m.ab === "a" || !m.mineAny} onClick={() => m.setAb("a")} title="The song's own layers">A · Original</button>
            <button aria-pressed={m.ab === "b" && m.mineAny} onClick={() => m.setAb("b")} disabled={!m.mineAny} title={m.mineAny ? "Everything Six AM built, together" : "Plays once the first layer is built"}><BLabel off={!m.mineAny}>B · Built</BLabel></button>
          </div>
        </InHead>
        <button type="button" className={s.ghost} aria-pressed={m.vocals} onClick={() => m.setVocals(!m.vocals)} title="Plays the song's own vocals under both A and B. Six AM can't build vocals yet.">{m.vocals ? "Vocals playing: on" : "Vocals playing: off"}</button>
        <span className={s.drScore} title="How close all the layers together sound to the song's own, as measured">closeness <b>{m.score ?? "–"}</b> / 100</span>
      </div>
    </>
  );
}

export function AllSaveBar({ m }: { m: AllModel }) {
  const ready = m.layers.some((x) => x.state === "ready" && !m.muted.includes(x.id));
  return (
    <div className={s.saveBar}>
      <span className={s.facts} role="status">{m.lay.state === "built" ? "This song is already built. Replace its built parts with these? Parts you placed yourself stay." : m.lay.state === "error" ? m.lay.text : "Saves the layers that are on and lays them out over the whole song. Parts you placed yourself stay."}</span>
      {m.lay.state === "built" && <button className={s.ghost} onClick={() => (m.lay.room ? void m.layOut("fill") : m.keep())}>{m.lay.room ? "Only fill empty slots" : "Keep as it is"}</button>}
      <button className={s.gold} onClick={() => void m.layOut(m.lay.state === "built" ? "replace" : "ask")} disabled={!ready || m.busy || m.lay.state === "saving"}>{m.lay.state === "saving" ? "Laying out…" : m.lay.state === "built" ? "Replace" : "Build the whole song"}</button>
    </div>
  );
}
