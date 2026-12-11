"use client";

// The parts of a direction that ask outside the panel, drawn on the laptop's 1440 × 900 stage: t2's quiet line, t3's
// card on the globe's edge, t4's rings round the schools you opened (t7's sheet of days is its panel). Phone leads for t2 and t3.
// shortcut: prototype only; t4 reads the globe's dot positions from the DOM every frame instead of from the globe's own
// projection (it must not touch the globe code while another session builds it).
import { useEffect, useRef, useState } from "react";
import type { Nav } from "../meander";
import { T_ENTRY, openedWhen, topicName, type Thread, type ThreadVariant } from "@/lib/thread-proto";
import { Recall, standing } from "./parts";

type S = { t: Thread; nav: Nav; v: ThreadVariant };

export function Stage({ t, nav, v }: S) {
  const calm = !nav.focus && !nav.inside && nav.view === "globe";
  // t11 with `&tentry=line` borrows t2's quiet line as its way in (round 3, an open question for the canvas)
  if ((v === "t2" || (v === "t11" && T_ENTRY === "line")) && calm && !nav.threadOpen) return <QuietLine t={t} nav={nav} />;
  if (v === "t3" && calm && !nav.threadOpen) return <EdgeCard t={t} />;
  if (v === "t4" && !nav.inside && nav.view === "globe") return <Rings t={t} nav={nav} />;
  return null;
}

function QuietLine({ t, nav }: { t: Thread; nav: Nav }) {
  const n = t.open.length;
  if (!n) return null;
  return (
    <button type="button" className="tp-quietline" onClick={nav.toggleThread}>
      <i aria-hidden="true" />{n === 1 ? "1 thing to recall" : `${n} things to recall`}
    </button>
  );
}

function EdgeCard({ t }: { t: Thread }) {
  const s = t.shown.find((x) => !t.marked.has(x.q.id)) ?? t.shown.find((x) => t.marked.has(x.q.id));
  const [gone, setGone] = useState(false);
  if (!s || gone) return null;
  const allDone = t.shown.every((x) => t.marked.has(x.q.id));
  const left = t.shown.filter((x) => !t.marked.has(x.q.id)).length;
  return (
    <aside className="tp-edge" aria-label="From your thread" onClick={(e) => e.stopPropagation()}>
      <Recall key={s.q.id} s={s} t={t} typed={false} />
      {allDone ? (
        <button type="button" className="tp-skip tp-edge-x" onClick={() => setGone(true)}>Done for today</button>
      ) : left > 1 ? <p className="tp-left">1 more after this</p> : null}
    </aside>
  );
}

type Spot = { id: string; x: number; y: number; st: "kept" | "fading" | "new" };
function Rings({ t, nav }: { t: Thread; nav: Nav }) {
  const ref = useRef<HTMLDivElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const mine = t.entries.filter((e) => e.field === nav.field.id);
  const other = t.entries.filter((e) => e.field !== nav.field.id && t.shown.some((s) => s.q.school === e.id && !t.marked.has(s.q.id)));
  const key = mine.map((e) => `${e.id}:${standing(t, e)}`).join("|") + t.marked.size;
  useEffect(() => {
    let raf = 0, last = "";
    const tick = () => {
      const stage = ref.current?.closest(".stage") as HTMLElement | null;
      if (stage) {
        const sr = stage.getBoundingClientRect(), k = sr.width / 1440;
        const out: Spot[] = [];
        for (const e of mine) {
          const dot = [...stage.querySelectorAll<HTMLElement>(`button.n[data-id="${e.id}"] .dot`)].find((d) => d.getClientRects().length && +getComputedStyle(d.closest("button")!).opacity > 0.3);
          if (!dot) continue;
          const r = dot.getBoundingClientRect();
          out.push({ id: e.id, x: Math.round((r.left + r.width / 2 - sr.left) / k), y: Math.round((r.top + r.height / 2 - sr.top) / k), st: standing(t, e) });
        }
        const s = JSON.stringify(out);
        if (s !== last) { last = s; setSpots(out); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- re-measures every frame; restarts when the rings' states change
  const pop = useRef<HTMLDivElement>(null);
  const ringBtns = useRef(new Map<string, HTMLButtonElement>());
  // keyboard: the question takes focus when it opens; Escape or Close hands focus back to its ring
  useEffect(() => { if (open) pop.current?.querySelector<HTMLElement>(".tp-q")?.focus(); }, [open]);
  const close = () => { const id = open; setOpen(null); if (id) requestAnimationFrame(() => ringBtns.current.get(id)?.focus()); };
  const sOpen = open ? t.shown.find((s) => s.q.school === open) : undefined;
  const spot = spots.find((p) => p.id === open);
  const fadingHere = spots.filter((p) => p.st === "fading" && t.shown.some((s) => s.q.school === p.id && !t.marked.has(s.q.id))).length;
  return (
    <div ref={ref} className="tp-rings-layer">
      {spots.filter((p) => p.st !== "new").map((p) => (
        p.st === "fading" && t.shown.some((s) => s.q.school === p.id) ? (
          <button key={p.id} type="button" className="tp-gring fading" style={{ left: p.x, top: p.y }} aria-label={`${mine.find((e) => e.id === p.id)?.name}: fading, recall it`}
            aria-expanded={open === p.id} ref={(b) => { if (b) ringBtns.current.set(p.id, b); else ringBtns.current.delete(p.id); }}
            onClick={() => setOpen(open === p.id ? null : p.id)} />
        ) : <i key={p.id} className={`tp-gring ${p.st}`} style={{ left: p.x, top: p.y }} aria-hidden="true" />
      ))}
      {sOpen && spot && (
        <div className="tp-pop" role="dialog" aria-label={sOpen.q.schoolName} ref={pop}
          onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}
          style={{ left: Math.min(spot.x + 26, 1440 - 380), top: Math.max(100, Math.min(spot.y - 40, 900 - 380)) }}>
          <button type="button" className="tp-skip tp-pop-x" onClick={close}>Close</button>
          <Recall s={sOpen} t={t} typed={false} kickerText={`You opened it ${openedWhen(sOpen.q.opened)}`} />
        </div>
      )}
      {!nav.focus && !nav.threadOpen && (fadingHere > 0 || other.length > 0) && (
        <p className="tp-ringhint">
          {fadingHere > 0 && "A broken ring is fading. Pick it to recall it."}
          {other.length > 0 && (
            <> <button type="button" onClick={() => nav.showField(other[0].field)}>{other.length} fading in {topicName(other[0].field)}</button></>
          )}
        </p>
      )}
    </div>
  );
}

/** Phone: the quiet line (t2) or the card (t3) above the list of schools. */
export function PhoneLead({ t, nav, v }: S) {
  if (nav.threadOpen || nav.focus || nav.view !== "globe") return null;
  if (v === "t2" || (v === "t11" && T_ENTRY === "line")) return <QuietLine t={t} nav={nav} />;
  if (v === "t3") return <EdgeCard t={t} />;
  return null;
}
