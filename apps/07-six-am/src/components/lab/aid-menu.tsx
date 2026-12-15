"use client";

// Phase 8 slice 2 (H4 for Melody / FX, design round 6 2.4 / 2.5, T265, T266): A on Melody and FX plays
// the chosen view of the original "other" part, picked from a menu by the A button: the whole part,
// or one listening aid's part (Held / Struck, Centre / Wide, Low / Mid / High). One fixed three-column
// grid; every option has a second line or none; a tick on the current one.
import { useEffect, useId, useRef, useState } from "react";
import { AID_PARTS, AID_PART_A, AID_PART_LINES, AID_PART_NAMES, type AidPart } from "@/lib/lab/aids";
import s from "./lab.module.css";

/** What A plays on Melody / FX: the whole "other" part, or one aid part. */
export type AView = "whole" | AidPart;
const GRID: (AidPart | null)[][] = [["held", "struck", null], ["centre", "wide", null], ["low", "mid", "high"]];

export function AidMenu({ view, onView, ready, whole, aWhole, active, onA }: {
  view: AView; onView: (v: AView) => void;
  /** The aids are made (before that, A plays the whole part and the menu says so). */
  ready: boolean;
  /** The menu's first item, "Whole …" ("melody & FX", "drop as is"), and A's words while it is chosen. */
  whole: string; aWhole: string;
  active: boolean; onA: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const shown: AView = ready ? view : "whole";
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); (box.current?.querySelector("[data-menu-btn]") as HTMLElement | null)?.focus(); } };
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", down); window.removeEventListener("keydown", key); };
  }, [open]);
  const pick = (v: AView) => { onView(v); setOpen(false); onA(); };
  const item = (v: AView, name: string, line: string | null) => (
    <button key={v} type="button" role="menuitemradio" aria-checked={shown === v} className={s.aidItem} data-on={shown === v ? "" : undefined} disabled={v !== "whole" && !ready} onClick={() => pick(v)}>
      <span className={s.aidTick} aria-hidden>{shown === v ? "✓" : ""}</span>
      <span>{name}{line && <small>{line}</small>}</span>
    </button>
  );
  return (
    <div className={s.aidMenuWrap} ref={box}>
      {/* U9-3: once A plays, a second click on it opens the menu (the ▾ beside it is wider too). */}
      <button aria-pressed={active} onClick={() => (active ? setOpen((o) => !o) : onA())} aria-haspopup="menu" aria-expanded={active ? open : undefined} data-original="" data-view={shown}
        title={active ? "Choose what A plays: the whole part or one listening aid" : undefined}>{shown === "whole" ? aWhole : `A · Original ${AID_PART_A[shown]}`}</button>
      <button type="button" className={s.aidCaret} data-menu-btn="" aria-haspopup="menu" aria-expanded={open} aria-controls={id} aria-label="What A plays" onClick={() => setOpen((o) => !o)}>▾</button>
      {open && (
        <div className={s.aidMenu} role="menu" id={id} aria-label="What A plays">
          {item("whole", `Whole ${whole}`, null)}
          <div className={s.aidHead}>Listening aids{!ready && <span> · being made, a few seconds</span>}</div>
          <div className={s.aidGrid}>
            {GRID.flat().map((p, i) => (p ? item(p, `${AID_PART_NAMES[p]} sounds`, AID_PART_LINES[p]) : <span key={`x${i}`} aria-hidden />))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Which aid parts A plays (AID_PARTS order) for a view: the whole part is Held + Struck (they sum to it). */
export const aidOnFor = (v: AView): boolean[] => AID_PARTS.map((p) => (v === "whole" ? p === "held" || p === "struck" : p === v));
