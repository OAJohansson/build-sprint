"use client";

// T11 Strand ledger (L74): T10's honest ledger drawn as T6's strand. The three groups (Fading, Still with you, Not asked
// yet) are stretches of one continuous thread, each school a knot on it: tied when it stayed, loose when it's fading,
// plain when it hasn't been asked. The words carry the meaning; the strand only carries the feeling, so nothing on screen
// asks you to learn what a "knot" is. A fading row holds its question and reveals in place; "Got it" moves the school up
// to Still with you, where its knot pulls tight once (the only motion, and only on that answer).
// Round 3 (critic): the open question stands alone at T2's size in place of the name, the waiting one shows only its
// name, fading knots are open rings the size of kept ones, and the panel's top edge is pinned.
// shortcut: prototype only, see thread-proto.ts.
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Nav } from "../meander";
import { T_FOLD, openedWhen, questionById, topicName, whenBack, type Entry, type Mark, type Sched, type Thread } from "@/lib/thread-proto";
import { AnswerBody, Marks, goTo, standing, type Standing } from "./parts";

type Stretch = Standing;
const LABEL: Record<Stretch, string> = { fading: "Fading", kept: "Still with you", new: "Not asked yet" };
const KNOT: Record<Stretch, string> = { fading: "loose", kept: "tied", new: "plain" };

type P = { t: Thread; nav: Nav; phone?: boolean; headingRef?: React.Ref<HTMLHeadingElement> };

// Round 3 copy (draft, T59): the top line counts only what you recalled ("from 3 places" read unclear and the
// Still with you rows already show where), and the empty line names what the thread will ask about.
const recalledLine = (t: Thread) => { const n = t.kept.length; return n ? `${n} ${n === 1 ? "thing" : "things"} recalled` : "Nothing recalled yet"; };
const T11_EMPTY = "Wander a bit. The thread will ask about what you open.";
/** `&tfold=fold`: a long Not asked yet shows this many rows, then "N more" (round 3, an open question for the canvas). */
const FOLD_AT = 3;

export function T11({ t, nav, headingRef }: P) {
  const today = (e: Entry) => t.visit.find((s) => s.q.school === e.id);
  const stretchOf = (e: Entry): Stretch => standing(t, e);
  const groups = (["fading", "kept", "new"] as Stretch[])
    .map((st) => ({ st, es: t.entries.filter((e) => stretchOf(e) === st) }))
    .filter((g) => g.es.length);
  const askable = (e: Entry) => { const s = today(e); return s && !t.marked.has(s.q.id) && !t.skipped.includes(s.q.id) ? s : undefined; };
  const firstAsk = t.entries.find((e) => askable(e));
  const [open, setOpen] = useState<string | null>(firstAsk?.id ?? null);
  const [just, setJust] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const box = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<{ st: Stretch; d: string }[]>([]);

  // After a mark the buttons you pressed are gone: put focus on the school's row wherever it now sits.
  const focusTo = useRef<string | null>(null);
  const [said, setSaid] = useState("");
  const mark = useCallback((q: string, m: Mark) => {
    t.mark(q, m);
    const school = questionById(q)?.school ?? null;
    const name = questionById(q)?.schoolName ?? "";
    setSaid(m === "got" ? `${name} moved to Still with you.` : `${name} stays under Fading.`);
    if (m === "got") setJust(school);
    // the next question opens straight away and takes focus; with none left, focus follows the school you marked
    const next = t.visit.find((s) => s.q.school !== school && !t.marked.has(s.q.id) && !t.skipped.includes(s.q.id))?.q.school ?? null;
    focusTo.current = next ?? school;
    setOpen(next);
  }, [t]);
  // "Not now" also hands the turn to the next question, so the second one never waits behind a closed first
  const skip = useCallback((q: string) => {
    t.skip(q);
    const school = questionById(q)?.school ?? null;
    const next = t.visit.find((s) => s.q.school !== school && !t.marked.has(s.q.id) && !t.skipped.includes(s.q.id))?.q.school ?? null;
    focusTo.current = next ?? school;
    setOpen(next);
  }, [t]);
  const tm = useMemo(() => ({ ...t, mark, skip }), [t, mark, skip]);
  const [unfolded, setUnfolded] = useState(false);

  const layoutKey = groups.map((g) => `${g.st}:${g.es.map((e) => e.id).join(",")}`).join("|") + `|${open}|${t.marked.size}|${t.skipped.length}|${unfolded}`;
  useLayoutEffect(() => {
    if (focusTo.current) { rows.current.get(focusTo.current)?.focus(); focusTo.current = null; }
    const el = box.current;
    if (!el) return;
    const draw = () => {
      // knot centres in the box's own (unscaled) coordinates
      const pts: { y: number; st: Stretch }[] = [];
      el.querySelectorAll<HTMLElement>(".tp-knot").forEach((k) => {
        let y = k.offsetHeight / 2, n: HTMLElement | null = k;
        while (n && n !== el) { y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
        pts.push({ y, st: (k.dataset.st as Stretch) ?? "new" });
      });
      if (!pts.length) { setPaths([]); return; }
      const X = 9;
      const seg = (a: number, b: number, i: number) => {
        const sw = i % 2 ? X + 6 : X - 6;
        return `M ${X} ${a} C ${sw} ${a + (b - a) * 0.4}, ${sw} ${a + (b - a) * 0.6}, ${X} ${b}`;
      };
      // each piece takes the look of the stretch it runs into, so a label and its stretch start together
      const out: { st: Stretch; d: string }[] = [{ st: pts[0].st, d: seg(0, pts[0].y, 1) }];
      for (let i = 1; i < pts.length; i++) out.push({ st: pts[i].st, d: seg(pts[i - 1].y, pts[i].y, i) });
      const last = pts[pts.length - 1];
      out.push({ st: last.st, d: seg(last.y, last.y + 34, pts.length) });
      setPaths(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layoutKey]);

  if (!t.entries.length) return <Empty nav={nav} headingRef={headingRef} />;
  const fold = (st: Stretch, n: number) => T_FOLD === "fold" && st === "new" && !unfolded && n > FOLD_AT + 1;

  // After a mark, the row's own line says where it stands and when it comes back (no extra line under it).
  // "back in 5 days", not "back on Tuesday": a weekday here reads like the "recalled Tuesday" beside it
  const backIn = (d: Date) => { const n = Math.max(1, Math.round((d.getTime() - t.now.getTime()) / 864e5)); return n === 1 ? "back tomorrow" : `back in ${n} days`; };
  const backOf = (s: Sched) => backIn((t.schedOf(s.q.id) ?? s).due);
  // Sublines only where they tell you something: what you just marked, a fading school's next turn, and when a
  // not-asked school was opened. Kept rows from earlier visits carry none (three "recalled Tuesday" in a row was noise),
  // and today's second question shows just its name until its turn.
  const sub = (e: Entry, st: Stretch): string | null => {
    const s = today(e);
    const topic = topicName(e.field);
    const m = s && t.marked.get(s.q.id);
    if (s && m === "got") return `${topic} · recalled today, ${backOf(s)}`;
    if (s && m) return `${topic} · ${m === "partly" ? "partly" : "not yet"}, ${backOf(s)}`;
    if (st === "fading") {
      if (s && !t.skipped.includes(s.q.id)) return null;
      if (s) return `${topic} · asks again next time`;
      const next = [...e.qs].sort((a, b) => a.due.getTime() - b.due.getTime())[0];
      return `${topic} · ${next ? backIn(next.due) : "back soon"}`;
    }
    if (st === "kept") return null;
    return `${topic} · opened ${openedWhen(e.at)}`;
  };

  return (
    <>
      <button type="button" className="x" onClick={nav.closeThread}>Close</button>
      <h2 className="sec" tabIndex={-1} ref={headingRef}>Your thread</h2>
      <p className="tsum">{recalledLine(t)}</p>
      {!groups.some((g) => g.st === "fading") && t.nextDue && (
        <p className="tsub">The thread asks about {t.nextDue.q.schoolName} {whenBack(t.nextDue.due)}.</p>
      )}
      <p className="sr-only" aria-live="polite">{said}</p>
      <div className="tp-sl" ref={box}>
        <svg aria-hidden="true">{paths.map((p, i) => <path key={i} className={p.st} d={p.d} />)}</svg>
        {groups.map((g) => (
          <section key={g.st} aria-label={LABEL[g.st]}>
            <h3 className="tkick">{LABEL[g.st]}</h3>
            <ol>
              {(fold(g.st, g.es.length) ? g.es.slice(0, FOLD_AT) : g.es).map((e) => {
                const s = askable(e);
                const isOpen = !!s && open === e.id;
                const line = sub(e, g.st);
                return (
                  <li key={e.id}>
                    <button type="button" className={`tp-slrow${isOpen ? " open" : ""}`} ref={(b) => { if (b) rows.current.set(e.id, b); else rows.current.delete(e.id); }}
                      onClick={() => (s ? setOpen(isOpen ? null : e.id) : goTo(nav, e.field, e.id))} aria-expanded={s ? isOpen : undefined}>
                      <span className={`tp-knot ${KNOT[g.st]}${just === e.id && g.st === "kept" ? " just" : ""}`} data-st={g.st} aria-hidden="true" />
                      {/* the open question already names its school, so it stands alone and leads (T2's size) */}
                      {isOpen && s ? <span className="nm ask">{s.q.ask}</span> : <span className="nm">{e.name}{line && <small>{line}</small>}</span>}
                    </button>
                    {isOpen && s && <Reveal s={s} t={tm} />}
                  </li>
                );
              })}
            </ol>
            {fold(g.st, g.es.length) && (
              <button type="button" className="tp-slmore" aria-label={`Show ${g.es.length - FOLD_AT} more not asked yet`} onClick={() => { focusTo.current = g.es[FOLD_AT].id; setUnfolded(true); }}>
                {g.es.length - FOLD_AT} more
              </button>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

/** The row already shows the question, so this is reveal and mark only. */
function Reveal({ s, t }: { s: Sched; t: Thread }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="tp-recall inrow">
      {!shown ? (
        <div className="tp-row">
          <button type="button" className="tp-go" onClick={() => setShown(true)}>Show the answer</button>
          <button type="button" className="tp-skip" onClick={() => t.skip(s.q.id)}>Not now</button>
        </div>
      ) : (
        <>
          <AnswerBody s={s} />
          <Marks s={s} t={t} />
        </>
      )}
    </div>
  );
}

/** Nothing opened yet: the loose end of a thread, and the one line. */
function Empty({ nav, headingRef }: { nav: Nav; headingRef?: React.Ref<HTMLHeadingElement> }) {
  return (
    <>
      <button type="button" className="x" onClick={nav.closeThread}>Close</button>
      <h2 className="sec" tabIndex={-1} ref={headingRef}>Your thread</h2>
      <div className="tp-sl empty">
        <svg aria-hidden="true"><path className="new" d="M 9 0 C 3 14, 15 26, 9 40 C 5 50, 11 56, 8 62" /></svg>
        <p className="pending">{T11_EMPTY}</p>
      </div>
    </>
  );
}
