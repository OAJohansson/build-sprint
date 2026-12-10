"use client";

// Shared pieces for the Your thread directions: one recall (ask → reveal → self-mark), the sourced answer, the marks,
// the cross-topic list and the prototype picker (PICKER.md, verbatim).
// shortcut: prototype only; the winning direction moves into card-parts and globals.css and this folder is deleted.
import { useLayoutEffect, useRef, useState } from "react";
import type { Nav } from "../meander";
import { getField, type FieldId } from "@/lib/content";
import { VARIANTS, openedWhen, topicName, whenBack, type Entry, type Mark, type Sched, type Thread, type ThreadVariant } from "@/lib/thread-proto";
import "./thread-proto.css";

/** Open a school in any topic: switch topic first when it's the other one. */
export function goTo(nav: Nav, field: FieldId, id: string) {
  if (nav.field.id !== field) {
    nav.showField(field);
    setTimeout(() => nav.openSchool(id), 0);
  } else nav.openSchool(id);
}

export const MARKS: { m: Mark; label: string }[] = [
  { m: "got", label: "Got it" },
  { m: "partly", label: "Partly" },
  { m: "notyet", label: "Not yet" },
];

/** The sourced answer: the names (the ones you opened brighter), one line that explains it, and where it's from. */
export function AnswerBody({ s, compact = false }: { s: Sched; compact?: boolean }) {
  const q = s.q;
  return (
    <div className="tp-ans">
      <p className="tp-ans-names">
        {q.answer.map((a, i) => (
          <span key={a} className={q.yours.includes(a) ? "y" : undefined}>{a}{i < q.answer.length - 1 ? ", " : ""}</span>
        ))}
      </p>
      {!compact && q.why && <p className="tp-why">{q.why}</p>}
      {q.source.url && (
        <a className="tp-src" href={q.source.url} target="_blank" rel="noreferrer">{q.source.label}</a>
      )}
    </div>
  );
}

export function Marks({ s, t, className = "" }: { s: Sched; t: Thread; className?: string }) {
  return (
    <div className={`tp-marks ${className}`} role="group" aria-label="How much did you have?">
      {MARKS.map(({ m, label }) => (
        <button key={m} type="button" className={`tp-mark ${m}`} onClick={() => t.mark(s.q.id, m)}>{label}</button>
      ))}
    </div>
  );
}

/** After a mark: when it comes back. */
export function Marked({ s, t, who }: { s: Sched; t: Thread; who?: string }) {
  const m = t.marked.get(s.q.id);
  const now = t.schedOf(s.q.id) ?? s;
  return (
    <p className="tp-done" aria-live="polite">
      <i className={m} aria-hidden="true" />
      {who ? `${who}: ` : ""}{m === "got" ? (who ? "kept." : "Kept.") : m === "partly" ? (who ? "partly." : "Partly.") : (who ? "not yet." : "Not yet.")} Back {whenBack(now.due)}.
    </p>
  );
}

/** One recall, start to end. `typed` shows a line to type on; `kicker` names where it's from. */
export function Recall({ s, t, typed = true, kicker = true, kickerText, big = false, revealLabel = "Show the answer", skipLabel = "Not now", className = "" }: {
  s: Sched; t: Thread; typed?: boolean; kicker?: boolean; kickerText?: string; big?: boolean; revealLabel?: string; skipLabel?: string; className?: string;
}) {
  const [shown, setShown] = useState(false);
  const [said, setSaid] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const done = t.marked.has(s.q.id);
  const reveal = () => { setSaid(input.current?.value.trim() ?? ""); setShown(true); };
  return (
    <div className={`tp-recall ${big ? "tp-big" : ""} ${className}`}>
      {kicker && <p className="tp-kick">{kickerText ?? `${topicName(s.q.field)} · you opened ${s.q.schoolName} ${openedWhen(s.q.opened)}`}</p>}
      <p className="tp-q" tabIndex={-1}>{s.q.ask}</p>
      {!shown && !done && (
        <>
          {typed && (
            <input ref={input} className="tp-type" type="text" name="recall" autoComplete="off" spellCheck={false}
              aria-label="Your answer (optional, not kept)" placeholder="Think it, or type it…" />
          )}
          <div className="tp-row">
            <button type="button" className="tp-go" onClick={reveal}>{revealLabel}</button>
            <button type="button" className="tp-skip" onClick={() => t.skip(s.q.id)}>{skipLabel}</button>
          </div>
        </>
      )}
      {shown && said && <p className="tp-yours">You said <q>{said}</q></p>}
      {(shown || done) && <AnswerBody s={s} />}
      {shown && !done && <Marks s={s} t={t} />}
      {done && <Marked s={s} t={t} />}
    </div>
  );
}

/** The three questions of a school as three small marks: filled kept, half partly, dashed due, faint not asked yet. */
export function Pips({ e }: { e: Entry; now?: Date }) {
  return (
    <span className="tp-pips" aria-hidden="true">
      {e.qs.map((x) => (
        <i key={x.q.id} className={x.q.id === e.dueQ ? "due" : x.last?.mark ?? "none"} />
      ))}
    </span>
  );
}

export function pipText(e: Entry, _now?: Date) { // eslint-disable-line @typescript-eslint/no-unused-vars
  const kept = e.qs.filter((x) => x.last?.mark === "got").length;
  const due = e.due ? 1 : 0;
  return [kept && `${kept} kept`, due && `${due} to recall`].filter(Boolean).join(", ") || "not asked yet";
}

/** Where a school stands, shared by t4's rings and t11's strand: fading while today's question about it isn't kept
 * (answered "partly" or "not yet" still counts as fading), or when it was asked before and never kept; kept once
 * anything about it was recalled; otherwise not asked yet. */
export type Standing = "fading" | "kept" | "new";
export function standing(t: Thread, e: Entry): Standing {
  const s = t.visit.find((x) => x.q.school === e.id);
  if (s && t.marked.get(s.q.id) !== "got") return "fading";
  if (e.kept) return "kept";
  if (e.qs.some((x) => x.asks.length)) return "fading";
  return "new";
}

/** What you're in the middle of, grouped by topic (L71). */
export function EntryList({ t, nav, show = "pips" }: { t: Thread; nav: Nav; show?: "pips" | "ideas" | "when" }) {
  const groups = (["philosophy", "music"] as FieldId[]).map((f) => ({ f, es: t.entries.filter((e) => e.field === f) })).filter((g) => g.es.length);
  return (
    <div className="tp-groups">
      {groups.map((g) => (
        <section key={g.f} className="tp-group">
          <h3 className="tkick">{topicName(g.f)}</h3>
          <ul className="tp-list">
            {g.es.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => goTo(nav, e.field, e.id)}>
                  <span className="nm">{e.name}</span>
                  {show === "pips" && <><Pips e={e} now={t.now} /><span className="sr-only">, {pipText(e, t.now)}</span></>}
                  {show === "ideas" && <span className="ct">{e.seen} of {e.total} {getField(e.field).words.ideas}</span>}
                  {show === "when" && <span className="ct">{pipText(e, t.now)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** "Still with you: 4 things, from 3 schools". The honest top line: what you recalled, not what you opened (brief §7). */
export function keptLine(t: Thread) {
  const n = t.kept.length;
  if (!n) return "Nothing recalled yet";
  const schools = new Set(t.kept.map((k) => k.q.school)).size;
  return `${n} ${n === 1 ? "thing" : "things"} recalled, from ${schools} ${schools === 1 ? "place" : "places"}`;
}
export const startedLine = (t: Thread) => {
  const fs = new Set(t.entries.map((e) => e.field));
  return `${t.entries.length} started ${fs.size > 1 ? "across Philosophy and Music" : `in ${[...fs].map(topicName).join("")}`}`;
};
export const EMPTY_LINE = "Wander a bit; the thread will ask you about it later.";

/** Next from here, across topics: unopened neighbours of the newest schools. */
export function nextPicks(t: Thread, n = 2) {
  const out: { field: FieldId; id: string; name: string; via: string; verb: string }[] = [];
  const seen = new Set(t.entries.map((e) => e.id));
  for (const e of t.entries) {
    const f = getField(e.field);
    for (const nb of f.neighbours(e.id)) {
      if (seen.has(nb.school.id) || out.some((o) => o.id === nb.school.id)) continue;
      out.push({ field: e.field, id: nb.school.id, name: f.nameOf(nb.school), via: e.name, verb: nb.verb.replace(/\bit\b/g, e.name) });
      break;
    }
    if (out.length >= n) break;
  }
  return out;
}

export function NextList({ t, nav }: { t: Thread; nav: Nav }) {
  const picks = nextPicks(t);
  if (!picks.length) return null;
  return (
    <>
      <h3 className="tkick">Next from here</h3>
      <ul className="nextl">
        {picks.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => goTo(nav, p.field, p.id)}>
              <i aria-hidden="true" />
              <span><b>{p.name}</b><small>{p.verb}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// ---------- the prototype picker (PICKER.md, verbatim; harness chrome, not a contestant) ----------

export function ProtoPicker({ v, set }: { v: ThreadVariant; set: (v: ThreadVariant) => void }) {
  const nav = useRef<HTMLElement>(null);
  const hl = useRef<HTMLSpanElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const i = VARIANTS.findIndex((x) => x.id === v);
  useLayoutEffect(() => {
    const el = items.current[i];
    if (el && hl.current) { hl.current.style.width = `${el.offsetWidth}px`; hl.current.style.transform = `translateX(${el.offsetLeft}px)`; }
    const r = requestAnimationFrame(() => requestAnimationFrame(() => nav.current?.setAttribute("data-ready", "")));
    return () => cancelAnimationFrame(r);
  }, [i]);
  useLayoutEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" && e.shiftKey) set(VARIANTS[(i + 1) % VARIANTS.length].id);
      else if (e.key === "ArrowLeft" && e.shiftKey) set(VARIANTS[(i - 1 + VARIANTS.length) % VARIANTS.length].id);
      else if (/^[0-9]$/.test(e.key)) { const n = e.key === "0" ? 9 : +e.key - 1; if (VARIANTS[n]) set(VARIANTS[n].id); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [i, set]);
  return (
    <nav className="proto-picker" aria-label="Prototype variants" ref={nav}>
      <span className="proto-picker-highlight" aria-hidden="true" ref={hl} />
      {VARIANTS.map((x, j) => (
        <button key={x.id} type="button" ref={(el) => { items.current[j] = el; }} className="proto-picker-item"
          data-active={x.id === v ? "" : undefined} aria-current={x.id === v ? "true" : undefined} onClick={() => set(x.id)}>
          {x.name}
        </button>
      ))}
    </nav>
  );
}
