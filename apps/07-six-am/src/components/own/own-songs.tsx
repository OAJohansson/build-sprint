"use client";

// Songs you own (Phase 8 slice 3, H6, H7; design round 6, 3.1–3.5b): on All tracks, below the
// SoundCloud list, in the same columns (T266). Choose a file or drop one anywhere on the page; it is
// split once in the background and kept on this computer. Nothing is uploaded.
// Graders: window.__sixamOwn (state, stored bytes, files per song, model runs; see the dev page).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { energyLabel, brightnessLabel, formatDuration, keyLabel, pct } from "@/lib/ears/labels";
import { styleLabels } from "@/lib/ears/styles";
import { ACCEPT, addOwnFile, cancelJob, getJob, MIN_SECONDS, queuedIds, runningId, splitAgain } from "@/lib/own/job";
import { formatSize, totalBytes } from "@/lib/own/size";
import { checkSongs, dropSong, readSongs, removeSongFiles, songFiles, type OwnNs, type OwnSong } from "@/lib/own/store";
import a from "@/components/analyse/analyse.module.css";
import { useOwnJob, useOwnSongs } from "./use-own";
import o from "./own.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const UNDO_MS = 6000;
// U10-1: why a 63 MB WAV takes 505 MB: the copy of the file plus 7 split parts, each as big as an uncompressed WAV of the song.
const KEPT_TIP = "Kept in this browser, on this computer: each song is a copy of your file plus its 7 split parts, each as big as an uncompressed WAV of the song. Nothing is uploaded.";

declare global {
  interface Window {
    __sixamOwn?: {
      ns: OwnNs;
      songs: () => OwnSong[];
      job: () => ReturnType<typeof getJob>;
      queued: () => string[];
      /** Every file kept for a song, and its size (OPFS). */
      files: (id: string) => Promise<{ name: string; bytes: number }[]>;
      /** What this browser holds: per song (list and OPFS), the total, and the browser's own estimate. */
      stored: () => Promise<{ songs: { id: string; listBytes: number; opfsBytes: number }[]; totalBytes: number; estimate: StorageEstimate | null }>;
      add: (file: File) => Promise<{ id: string; existing: boolean; error?: string }>;
      cancel: (id?: string) => void;
      splitAgain: (id: string) => void;
      /** Remove at once (no Undo window): the song's folder and its row. */
      remove: (id: string) => Promise<void>;
    };
  }
}

// shortcut: the Undo moment lives in this page; leaving or reloading during it finishes the removal (U10-6), and a folder whose delete the closing page cut short is swept on the next load. Move Undo into a store if it should survive a reload.
export function OwnSongs({ ns, onOpen }: { ns: OwnNs; onOpen?: (id: string) => void }) {
  const songs = useOwnSongs(ns);
  const job = useOwnJob();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ id: string; name: string } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A song left "splitting" by a closed page is "stopped"; a kept one whose parts are gone says so.
  useEffect(() => { void checkSongs(ns, runningId()); }, [ns]);

  const add = useCallback(async (files: File[]) => {
    setNote(null);
    for (const f of files) {
      const r = await addOwnFile(ns, f);
      if (r.error) setNote(r.error);
      else if (r.existing) setNote(`${f.name} is already here.`);
    }
  }, [ns]);

  // 3.2: while files are dragged over the page, the whole page is the drop target.
  useEffect(() => {
    let depth = 0;
    const has = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    const enter = (e: DragEvent) => { if (!has(e)) return; depth++; setDrag(true); };
    const leave = (e: DragEvent) => { if (!has(e)) return; depth = Math.max(0, depth - 1); if (!depth) setDrag(false); };
    const over = (e: DragEvent) => { if (has(e)) { e.preventDefault(); e.dataTransfer!.dropEffect = "copy"; } };
    const drop = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      depth = 0;
      setDrag(false);
      void add([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragenter", enter); window.removeEventListener("dragleave", leave); window.removeEventListener("dragover", over); window.removeEventListener("drop", drop); };
  }, [add]);

  /** Removing really deletes after the Undo moment (or at once when another is removed). */
  const finishRemove = useCallback((id: string) => { void removeSongFiles(id).then(() => dropSong(ns, id)); }, [ns]);
  const remove = (s: OwnSong) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    if (removed) finishRemove(removed.id);
    if (runningId() === s.id || queuedIds().includes(s.id)) cancelJob(s.id);
    setConfirm(null);
    setRemoved({ id: s.id, name: s.name });
    undoTimer.current = setTimeout(() => { finishRemove(s.id); setRemoved(null); }, UNDO_MS);
  };
  const undo = () => { if (undoTimer.current) clearTimeout(undoTimer.current); setRemoved(null); };
  // U10-6: leaving or reloading during the Undo moment finishes the removal (it doesn't come back).
  // The row goes from the list at once (localStorage, synchronous); a folder whose delete didn't
  // finish before the page went is swept on the next load (checkSongs).
  const removedRef = useRef(removed);
  useEffect(() => { removedRef.current = removed; }, [removed]);
  useEffect(() => {
    const flush = () => {
      const r = removedRef.current;
      if (!r) return;
      if (undoTimer.current) clearTimeout(undoTimer.current);
      dropSong(ns, r.id);
      void removeSongFiles(r.id);
      removedRef.current = null;
    };
    addEventListener("pagehide", flush);
    return () => { removeEventListener("pagehide", flush); flush(); };
  }, [ns]);

  const open = (id: string) => { if (onOpen) onOpen(id); else router.push(`/map?id=${encodeURIComponent(id)}`); };

  useEffect(() => {
    window.__sixamOwn = {
      ns,
      songs: () => readSongs(ns),
      job: () => getJob(),
      queued: () => queuedIds(),
      files: (id) => songFiles(id),
      stored: async () => {
        const list = readSongs(ns);
        const per = await Promise.all(list.map(async (x) => ({ id: x.id, listBytes: x.bytes, opfsBytes: (await songFiles(x.id)).reduce((t, f) => t + f.bytes, 0) })));
        return { songs: per, totalBytes: per.reduce((t, x) => t + x.opfsBytes, 0), estimate: (await navigator.storage.estimate?.().catch(() => null)) ?? null };
      },
      add: (file) => addOwnFile(ns, file),
      cancel: (id) => cancelJob(id),
      splitAgain: (id) => splitAgain(id),
      remove: async (id) => { if (runningId() === id) cancelJob(id); await removeSongFiles(id); dropSong(ns, id); },
    };
    return () => { delete window.__sixamOwn; };
  }, [ns]);

  const total = totalBytes(songs.map((x) => ({ bytes: x.bytes, removing: x.id === removed?.id })));
  const empty = songs.length === 0;
  return (
    <section className={o.own} aria-label="Songs you own">
      <div className={o.grp}>
        <h2>Songs you own</h2>
        {empty ? null : <span className={o.size} tabIndex={0} title={KEPT_TIP} aria-describedby="own-kept-tip">{formatSize(total)} on this computer</span>}
        <span id="own-kept-tip" className={o.vh}>{KEPT_TIP}</span>
        <button type="button" className={o.ghost} onClick={() => input.current?.click()} title="Or drop a file anywhere on this page.">Choose a file</button>
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void add(f); }} />
        {note ? <span className={o.note} role="status">{note}</span> : null}
      </div>
      {empty ? (
        <div className={o.drop} onClick={() => input.current?.click()}>
          <div><b>Drop an MP3, WAV or AIFF here</b><p>Kept on this computer, never uploaded.</p></div>
        </div>
      ) : (
        <div className={a.grid} role="grid" aria-label="Songs you own">
          <div className={cx(a.cols, a.head, o.head)} role="row">
            <span className={cx(a.th, a.right)} role="columnheader">#</span>
            <span className={a.th} role="columnheader">Track</span>
            {/* U12-7: plain words over the style columns; what the number is, in the tip. */}
            <span className={a.th} role="columnheader" title="The style Six AM hears most strongly, and how strongly it matches (%)">Style match</span>
            <span className={cx(a.th, a.lo)} role="columnheader" title="The next style Six AM hears, and how strongly it matches (%)">Second style</span>
            <span className={cx(a.th, a.right)} role="columnheader">BPM</span>
            <span className={cx(a.th, a.keyCell)} role="columnheader">Key</span>
            <span className={a.th} role="columnheader">Energy</span>
            <span className={cx(a.th, a.lo)} role="columnheader">Tone</span>
            <span className={cx(a.th, a.right, a.lo)} role="columnheader">Time</span>
            <span className={cx(a.th, a.lo)} role="columnheader">Size</span>
            <span className={a.th} role="columnheader" />
          </div>
          {songs.map((x, i) => (
            removed?.id === x.id ? (
              <div key={x.id} className={cx(a.cols, a.row, o.msgRow)} role="row">
                <span className={cx(a.num, a.idx)} role="gridcell">{i + 1}</span>
                <span className={o.msg} role="gridcell">Removed {x.name} · <button type="button" className={a.actBtn} onClick={undo} autoFocus>Undo</button></span>
              </div>
            ) : confirm === x.id ? (
              <div key={x.id} className={cx(a.cols, a.row, o.msgRow)} role="row">
                <span className={cx(a.num, a.idx)} role="gridcell">{i + 1}</span>
                <span className={o.msg} role="gridcell">
                  Remove this song&rsquo;s parts? Frees {formatSize(x.bytes)}. Your file stays where it is.
                  <button type="button" className={a.actBtn} onClick={() => setConfirm(null)} autoFocus>Keep</button>
                  <button type="button" className={o.pill} onClick={() => remove(x)}>Remove</button>
                </span>
              </div>
            ) : (
              <SongRow key={x.id} s={x} n={i + 1} job={job?.id === x.id ? job : null} queued={queuedIds().includes(x.id)} onOpen={open} onRemove={() => setConfirm(x.id)} />
            )
          ))}
        </div>
      )}
      {drag ? (
        <div className={o.dragover} aria-hidden="true"><div><b>Drop to add a song you own</b><span>Kept on this computer, never uploaded.</span></div></div>
      ) : null}
    </section>
  );
}

function SongRow({ s, n, job, queued, onOpen, onRemove }: { s: OwnSong; n: number; job: ReturnType<typeof getJob>; queued: boolean; onOpen: (id: string) => void; onRemove: () => void }) {
  const r = s.row;
  const kept = s.state === "kept";
  const names = r ? styleLabels(r.styles.map((x) => x.style)) : [];
  const style = (k: number, lo?: boolean) => r?.styles[k] ? (
    <span role="gridcell" className={cx(a.styleCell, lo && a.lo, o.wrapCell)} title={`${names[k]} · ${pct(r.styles[k].p)} % likely`}><span className={a.sName}>{names[k]}</span><span className={a.pct}>{pct(r.styles[k].p)}</span></span>
  ) : <span role="gridcell" className={cx(a.dim, lo && a.lo)}>–</span>;
  let status: React.ReactNode = null;
  if (job) {
    const p = Math.round(job.progress * 100);
    status = (
      <span className={o.prog}>
        <span>Splitting</span>
        <span className={o.pb} role="progressbar" aria-label="Split progress" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${job.progress})` }} /></span>
        <span className={a.num}>{job.left ?? ""}</span>
      </span>
    );
  } else if (queued) status = <span className={a.muted}>Waiting to split</span>;
  else if (s.state === "stopped") status = <span className={a.muted}>Split stopped when the page closed · <button type="button" className={a.actBtn} onClick={(e) => { e.stopPropagation(); splitAgain(s.id); }}>Split again</button></span>;
  else if (s.state === "failed" && s.error === "short") status = <span className={a.failed}>Too short to split (under {MIN_SECONDS} s)</span>;
  else if (s.state === "failed") {
    status = (
      <span title={s.error}>
        <span className={a.failed}>{s.error === "gone" ? "Parts gone" : "Couldn’t split"}</span>{" · "}
        <button type="button" className={a.actBtn} onClick={(e) => { e.stopPropagation(); splitAgain(s.id); }}>Split again</button>
      </span>
    );
  } else if (s.state === "splitting") status = <span className={a.muted}>Waiting to split</span>;
  const busy = !!job || queued || s.state === "splitting";
  return (
    <div
      className={cx(a.cols, a.row, kept && a.pick, o.row)}
      role="row" tabIndex={0} data-row="" data-own={s.id}
      onClick={() => { if (kept) onOpen(s.id); }}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget && kept) onOpen(s.id); }}
      aria-label={kept ? `${s.name}: open in Listen` : undefined}
    >
      <span className={cx(a.num, a.idx)} role="gridcell">{n}</span>
      <span className={a.track} role="gridcell" title={s.fileName}><b>{s.name}</b></span>
      {/* While splitting (or stopped), the status takes Style and Also; tempo, key, energy and tone
          fill in as soon as the analysis is done (U10-3). */}
      {status ? <span role="gridcell" className={o.status}>{status}</span> : <>{style(0)}{style(1, true)}</>}
      <span className={a.bpm} role="gridcell">{r ? r.bpm.toFixed(1) : <span className={a.dim}>–</span>}</span>
      <span role="gridcell" className={a.keyCell}>{r ? keyLabel(r.key, r.scale) : <span className={a.dim}>–</span>}</span>
      <span role="gridcell">{r ? <Energy value={r.energy} /> : <span className={a.dim}>–</span>}</span>
      <span role="gridcell" className={cx(a.muted, a.lo)}>{r ? brightnessLabel(r.brightness) : ""}</span>
      <span className={cx(a.time, a.lo)} role="gridcell">{s.durationSec ? formatDuration(s.durationSec * 1000) : ""}</span>
      <span className={cx(a.lo, o.sizeCell)} role="gridcell" title={sizeTip(s)}>{s.bytes ? formatSize(s.bytes) : ""}</span>
      <span role="gridcell" className={o.act}>
        {busy ? <button type="button" className={cx(a.actBtn, o.tbtn)} onClick={(e) => { e.stopPropagation(); cancelJob(s.id); }}>Cancel</button>
          : <button type="button" className={cx(a.actBtn, o.rm)} aria-label={`Remove ${s.name}`} onClick={(e) => { e.stopPropagation(); onRemove(); }}>Remove</button>}
      </span>
    </div>
  );
}

/** U10-1: what a row's size is made of. */
function sizeTip(s: OwnSong): string | undefined {
  if (!s.bytes) return undefined;
  if (s.state !== "kept") return `Your file's copy, ${formatSize(s.bytes)}`;
  return `A copy of your file (${formatSize(s.fileBytes)}) plus its 7 split parts (${formatSize(Math.max(0, s.bytes - s.fileBytes))})`;
}

function Energy({ value }: { value: number }) {
  const lit = Math.max(1, Math.round(value * 5));
  return (
    <span className={a.meter} role="img" aria-label={`Energy ${energyLabel(value)}, ${Math.round(value * 100)} of 100`} title={`Energy ${energyLabel(value)}`}>
      {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < lit ? a.on : undefined} />)}
    </span>
  );
}
