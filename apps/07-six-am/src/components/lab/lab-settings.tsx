"use client";

// Fidelity round (design round 6, T285): the Lab's ⚙ opens a small menu instead of leaving the page:
// "Settings" (the page) and "Sound credits" (moved here from Make's sound strip, nothing removed).
import Link from "next/link";
import { Settings } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import s from "./lab.module.css";

export function LabSettings() {
  const [open, setOpen] = useState<"menu" | "credits" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); btn.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className={s.setBox} ref={box}>
      <button ref={btn} type="button" className={s.setBtn} aria-label="Settings" title="Settings" aria-haspopup="menu" aria-expanded={open !== null} aria-controls={id} onClick={() => setOpen(open ? null : "menu")}>
        <Settings size={17} strokeWidth={1.5} aria-hidden />
      </button>
      {open === "menu" && (
        <div className={s.setMenu} role="menu" id={id} aria-label="Settings">
          <Link role="menuitem" className={s.setItem} href="/settings">Settings</Link>
          <button role="menuitem" type="button" className={s.setItem} onClick={() => setOpen("credits")}>Sound credits</button>
        </div>
      )}
      {open === "credits" && (
        <div className={`${s.setMenu} ${s.setCredits}`} id={id} role="dialog" aria-label="Sound credits">
          <div className={s.creditsTop}><b>Sound credits</b><button className={s.textBtn} onClick={() => setOpen(null)} aria-label="Close the sound credits" autoFocus>✕</button></div>
          <p><span className={s.muted}>Drums:</span> 120 recordings from Freesound and Sonic Pi, all CC0, free to use with no credit needed. Thanks to the people who recorded them.</p>
          <p><span className={s.muted}>Bass:</span> the sampled electric bass and upright bass are from <a href="https://github.com/nbrosowsky/tonejs-instruments" target="_blank" rel="noreferrer">tonejs-instruments</a> by Nicholas Brosowsky, licensed <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>; Six AM trimmed and re-encoded them. The other basses are Six AM&apos;s own synth.</p>
          <p><span className={s.muted}>Splitting:</span> songs are split in your browser by <a href="https://github.com/facebookresearch/demucs" target="_blank" rel="noreferrer">HT Demucs</a> (Meta, MIT) and the drums by the MDX23C DrumSep model by aufr33 and jarredou (non-commercial use).</p>
          <a className={s.textBtn} href="/kits/LICENSES.md" target="_blank" rel="noreferrer">Every file, its source and licence</a>
        </div>
      )}
    </div>
  );
}
