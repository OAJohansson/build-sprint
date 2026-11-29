"use client";

// Canvas comment 2 (owner, 29 Nov): topics and Your thread move into a side menu behind an icon, top left; Globe and
// Timeline stay in the header beside Meander. Two directions behind `?menu=m1|m2` for the owner to pick:
//  m1 "Shelves": one thread across all topics at the top, then topics on shelves (Ideas, Arts and culture, Skills),
//     the ones still to come listed quietly as "soon", so the menu already has room for them.
//  m2 "Topic first": just the topics, each with its own thread under it (today's model, one thread per topic);
//     topics still to come stay out of the menu, with one quiet line saying more are on the way.
// shortcut: prototype only; the coming topics are a hard-coded list from the backlog, and the "all topics" thread in
// m1 is a mockup of a model not built (today each topic keeps its own thread).
import { useEffect, useState } from "react";
import { FIELD_IDS, getField, type FieldId } from "@/lib/content";
import type { Nav } from "./meander";

export type MenuVariant = "m1" | "m2";

/** `?menu=m1|m2` turns the side menu on (prototype); otherwise today's header. */
export function useMenuVariant(): MenuVariant | null {
  const [v, setV] = useState<MenuVariant | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("menu");
    const id = requestAnimationFrame(() => setV(q === "m1" || q === "m2" ? q : null));
    return () => cancelAnimationFrame(id);
  }, []);
  return v;
}

// Shelves (m1): live topics by id, the rest are backlog ideas shown as "soon".
const SHELVES: { name: string; items: (FieldId | string)[] }[] = [
  { name: "Ideas", items: ["philosophy", "Mental models", "Political science"] },
  { name: "Arts and culture", items: ["music", "Architecture", "Fashion"] },
  { name: "Skills", items: ["The art of conversation"] },
];
const isField = (x: string): x is FieldId => (FIELD_IDS as readonly string[]).includes(x);

export function MenuButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button type="button" className="mbtn" aria-label="Menu" aria-expanded={open} aria-controls="side-menu" onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
    </button>
  );
}

export function SideMenu({ nav, variant, open, onClose }: { nav: Nav; variant: MenuVariant; open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  const go = (id: FieldId) => { nav.showField(id); onClose(); };
  const thread = () => { if (!nav.threadOpen) nav.toggleThread(); onClose(); };
  const cur = nav.field.id;
  const topic = (id: FieldId) => (
    <button type="button" className="smt" aria-current={cur === id ? "page" : undefined} onClick={() => go(id)}>
      {getField(id).words.field}
    </button>
  );
  return (
    <>
      <div className="smscrim" onClick={onClose} aria-hidden="true" />
      <aside id="side-menu" className={`sidemenu ${variant}`} aria-label="Menu">
        <div className="smhead">
          <span className="smtitle">Meander</span>
          <button type="button" className="smx" aria-label="Close the menu" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>
        {variant === "m1" ? (
          <>
            <button type="button" className="smthread" onClick={thread}>
              <i aria-hidden="true" />
              <span><b>Your thread</b><em>Everything you&apos;ve explored, across all topics</em></span>
            </button>
            <p className="smk">Topics</p>
            {SHELVES.map((s) => (
              <section key={s.name} className="smshelf">
                <h3>{s.name}</h3>
                <ul>
                  {s.items.map((it) => (
                    <li key={it}>{isField(it) ? topic(it) : <span className="smt soon">{it}<small>soon</small></span>}</li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <>
            <p className="smk">Topics</p>
            <ul className="smtopics">
              {FIELD_IDS.map((id) => (
                <li key={id}>
                  {topic(id)}
                  {cur === id && (
                    <button type="button" className="smsub" onClick={thread}>
                      <i aria-hidden="true" />Your thread in {getField(id).words.field}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="smmore">More topics on the way: architecture, mental models, the art of conversation.</p>
          </>
        )}
      </aside>
    </>
  );
}
