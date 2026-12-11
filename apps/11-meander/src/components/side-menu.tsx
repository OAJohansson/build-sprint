"use client";

// The side menu, "Shelves" (canvas comment 2, M1, approved in L67): behind an icon top left, on laptop and phone.
// One "Your thread" card across all topics at the top, then the topics on shelves (Ideas, Arts and culture, Skills),
// the ones still to come listed quietly as "soon". A modal panel: it traps Tab, Esc or the scrim closes it, and
// focus goes back to the menu button.
// shortcut: the "soon" topics are a hard-coded list from the backlog; move them into the content once a third topic is
// being built.
import { useEffect, useRef, type RefObject } from "react";
import { FIELD_IDS, getField, type FieldId } from "@/lib/content";
import type { Nav } from "./meander";

const SHELVES: { name: string; items: (FieldId | string)[] }[] = [
  { name: "Ideas", items: ["philosophy", "Mental models", "Political science"] },
  { name: "Arts and culture", items: ["music", "Architecture", "Fashion"] },
  { name: "Skills", items: ["The art of conversation"] },
];
const isField = (x: string): x is FieldId => (FIELD_IDS as readonly string[]).includes(x);

export function MenuButton({ open, onClick, ref }: { open: boolean; onClick: (e: React.MouseEvent<HTMLElement>) => void; ref: RefObject<HTMLButtonElement | null> }) {
  return (
    <button type="button" ref={ref} className="mbtn" aria-label="Menu" aria-expanded={open} aria-haspopup="dialog" onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
    </button>
  );
}

/** F2: the topic in the header ("Meander · Music ▾") opens the same menu, where the topics are. */
export function TopicButton({ name, open, onClick }: { name: string; open: boolean; onClick: (e: React.MouseEvent<HTMLElement>) => void }) {
  return (
    <button type="button" className="fcur" aria-expanded={open} aria-haspopup="dialog" aria-label={`${name}, change topic`} onClick={onClick}>
      {name}
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

/**
 * Your thread's way in. The hook for the Your thread workstream (L67, L70 onwards): today it opens the thread view
 * as it is; replace what `onOpen` does and the two lines of copy here when the new design is approved.
 */
// shortcut: one entry, but it opens the current topic's thread (each topic keeps its own today), so the copy names
// the topic (F3); the Your thread design (L70+) decides the cross-topic model and this copy with it.
function YourThreadEntry({ topic, onOpen }: { topic: string; onOpen: () => void }) {
  return (
    <button type="button" className="smthread" onClick={onOpen}>
      <b>Your thread</b>
      <em>Everything you&apos;ve explored in {topic}</em>
    </button>
  );
}

const FOCUSABLE = "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

export function SideMenu({ nav, open, onClose, returnTo }: { nav: Nav; open: boolean; onClose: () => void; returnTo: RefObject<HTMLElement | null> }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const back = returnTo.current, el = panel.current;
    // the current topic first, so Enter keeps you where you are; otherwise the first thing in the menu
    (panel.current?.querySelector<HTMLElement>("[aria-current='page']") ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    // Capture phase: Esc closes the menu only, before the app's own Esc closes an open school too.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const els = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || !panel.current.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !panel.current.contains(at))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      // back to the menu button, unless something else (a topic's new screen) has taken focus already
      if (back && (!document.activeElement || document.activeElement === document.body || el?.contains(document.activeElement))) back.focus({ preventScroll: true });
    };
  }, [open, onClose, returnTo]);
  if (!open) return null;
  const go = (id: FieldId) => { nav.showField(id); onClose(); };
  const thread = () => { if (!nav.threadOpen) nav.toggleThread(); onClose(); };
  const cur = nav.field.id;
  return (
    <>
      <div className="smscrim" onClick={onClose} aria-hidden="true" />
      <aside id="side-menu" className="sidemenu" role="dialog" aria-modal="true" aria-label="Menu" ref={panel}>
        <div className="smhead">
          <span className="smtitle">Meander</span>
          <button type="button" className="smx" aria-label="Close the menu" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>
        <YourThreadEntry topic={nav.field.words.field.toLowerCase()} onOpen={thread} />
        {SHELVES.map((s) => (
          <section key={s.name} className="smshelf" aria-label={s.name}>
            <h3>{s.name}</h3>
            <ul>
              {s.items.map((it) => (
                <li key={it}>
                  {isField(it) ? (
                    <button type="button" className="smt" aria-current={cur === it ? "page" : undefined} onClick={() => go(it)}>
                      {getField(it).words.field}
                    </button>
                  ) : (
                    <span className="smt soon">{it}<small>soon</small></span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </aside>
    </>
  );
}
