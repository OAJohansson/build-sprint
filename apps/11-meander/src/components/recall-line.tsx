"use client";

// The map's one nudge (L76): "2 things to recall" with a brass dot, only while something is due; never "0". It opens
// Your thread. Laptop: top right of the map. Phone: its own row under the tabs, kept even when empty so the globe never
// moves.
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRecallDue } from "@/lib/use-thread";
import type { Nav } from "./meander";

const noop = () => () => {};
export const recallCount = (n: number) => (n === 1 ? "1 thing to recall" : `${n} things to recall`);

export function RecallLine({ nav, phone = false }: { nav: Nav; phone?: boolean }) {
  const n = useRecallDue();
  // the count comes from this browser's storage, so the server draws the empty row and the line appears once mounted
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  // opened from here, closing the thread brings focus back here (if the line is still there; with nothing left to
  // recall it's gone, and focus stays where the app puts it)
  const btn = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (nav.threadOpen || !opened.current) return;
    opened.current = false;
    if (!document.activeElement || document.activeElement === document.body) btn.current?.focus({ preventScroll: true });
  }, [nav.threadOpen]);
  const line = mounted && n > 0 && !nav.threadOpen && (
    <button type="button" ref={btn} className="recall-line" aria-label={`${recallCount(n)}: open Your thread`}
      onClick={(e) => { e.stopPropagation(); opened.current = true; nav.toggleThread(); }}>
      <i aria-hidden="true" />{recallCount(n)}
    </button>
  );
  return phone ? <div className="recall-row">{line}</div> : line || null;
}
