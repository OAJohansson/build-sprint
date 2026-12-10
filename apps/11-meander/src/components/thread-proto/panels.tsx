"use client";

// The Your thread directions' panels (what opens from the menu's "Your thread"; t11 is in strand-ledger.tsx), each usable on the laptop card
// and the phone screen. Where a direction also asks outside the panel, that part is in stage.tsx.
// shortcut: prototype only, see thread-proto.ts.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Nav } from "../meander";
import type { FieldId } from "@/lib/content";
import { NOW, ago, dayName, openedWhen, shortDay, topicName, whenBack, type Entry, type Sched, type Thread } from "@/lib/thread-proto";
import { AnswerBody, EntryList, Marked, Marks, NextList, Pips, Recall, goTo, keptLine, pipText, standing, startedLine, type Standing } from "./parts";
import { T11 } from "./strand-ledger";

type P = { t: Thread; nav: Nav; phone?: boolean; headingRef?: React.Ref<HTMLHeadingElement> };

function Head({ nav, headingRef, title = "Your thread" }: { nav: Nav; headingRef?: React.Ref<HTMLHeadingElement>; title?: string }) {
  return (
    <>
      <button type="button" className="x" onClick={nav.closeThread}>Close</button>
      <h2 className="sec" tabIndex={-1} ref={headingRef}>{title}</h2>
    </>
  );
}

function AllDone({ t }: { t: Thread }) {
  return <p className="tp-quiet">Nothing to recall right now. {t.nextDue ? `Next one ${whenBack(t.nextDue.due)}.` : ""}</p>;
}

// ---------- t1 Panel: today's panel with recall on top (the safe baseline) ----------
export function T1({ t, nav, headingRef }: P) {
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{keptLine(t)}</p>
      <p className="tsub">{startedLine(t)}</p>
      {t.shown.length > 0 && (
        <section className="tp-block" aria-label="From your thread">
          <h3 className="tkick">From your thread</h3>
          {t.shown.map((s) => <Recall key={s.q.id} s={s} t={t} />)}
        </section>
      )}
      <NextList t={t} nav={nav} />
      <EntryList t={t} nav={nav} />
      <p className="legend tp-legend" aria-hidden="true">
        <span><Pip c="got" />recalled</span><span><Pip c="partly" />partly</span><span><Pip c="due" />to recall</span>
      </p>
    </>
  );
}
const Pip = ({ c }: { c: string }) => <span className="tp-pips"><i className={c} /></span>;

// ---------- t2 Quiet line: one question at a time, big, the rest below ----------
export function T2({ t, nav, headingRef }: P) {
  const cur = t.shown.find((s) => !t.marked.has(s.q.id)) ?? t.shown[t.shown.length - 1];
  const idx = cur ? t.shown.indexOf(cur) : -1;
  const allDone = t.shown.every((s) => t.marked.has(s.q.id));
  // the one you just marked stays in view as a line above the next, so the mark visibly lands
  const prev = idx > 0 && t.marked.has(t.shown[idx - 1].q.id) ? t.shown[idx - 1] : undefined;
  const one = useRef<HTMLElement>(null);
  const last = useRef(cur?.q.id);
  useEffect(() => {
    // the buttons you pressed are gone once the next question takes their place: focus goes to that question
    if (last.current !== cur?.q.id) { last.current = cur?.q.id; one.current?.querySelector<HTMLElement>(".tp-q")?.focus(); }
  }, [cur?.q.id]);
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      {cur ? (
        <section className="tp-one" aria-label="To recall" ref={one}>
          {prev && <Marked s={prev} t={t} who={prev.q.schoolName} />}
          <Recall key={cur.q.id} s={cur} t={t} big
            kickerText={`${t.shown.length > 1 ? `${idx + 1} of ${t.shown.length} · ` : ""}${topicName(cur.q.field)} · you opened ${cur.q.schoolName} ${openedWhen(cur.q.opened)}`} />
          {allDone && <p className="tp-quiet">{t.shown.length > 1 ? "That’s both." : "That’s it for today."} Next one {t.nextDue ? whenBack(t.nextDue.due) : "later"}.</p>}
        </section>
      ) : <AllDone t={t} />}
      <hr />
      <p className="tsum">{keptLine(t)}</p>
      <EntryList t={t} nav={nav} show="ideas" />
    </>
  );
}

// ---------- t3 Edge card: the panel is progress only; asking happens on the globe's edge ----------
export function T3({ t, nav, headingRef }: P) {
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{keptLine(t)}</p>
      <p className="tsub">{startedLine(t)}</p>
      <EntryList t={t} nav={nav} show="when" />
      <NextList t={t} nav={nav} />
    </>
  );
}

// ---------- t4 Rings: the list mirrors the rings on the globe ----------
export function T4({ t, nav, headingRef, phone }: P) {
  // phone has no rings on its globe to pick, so the first fading school opens where the thread opens
  const [open, setOpen] = useState<string | null>(phone ? (t.shown.find((s) => !t.marked.has(s.q.id))?.q.school ?? null) : null);
  const groups = (["philosophy", "music"] as FieldId[]).map((f) => ({ f, es: t.entries.filter((e) => e.field === f) })).filter((g) => g.es.length);
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{keptLine(t)}</p>
      <p className="tsub">A full ring stayed with you. A broken one is fading.</p>
      {groups.map((g) => (
        <section key={g.f}>
          <h3 className="tkick">{topicName(g.f)}</h3>
          <ul className="tp-rings">
            {g.es.map((e) => {
              const due = t.shown.find((s) => s.q.school === e.id);
              return (
                <li key={e.id}>
                  <button type="button" onClick={() => (due ? setOpen(open === e.id ? null : e.id) : goTo(nav, e.field, e.id))} aria-expanded={due ? open === e.id : undefined}>
                    <Ring st={standing(t, e)} />
                    <span className="nm">{e.name}</span>
                    <span className="ct">{{ fading: "fading", kept: "kept", new: "not asked yet" }[standing(t, e)]}</span>
                  </button>
                  {due && open === e.id && <Recall s={due} t={t} kicker={false} typed={false} className="inrow" />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
export function Ring({ st }: { st: Standing }) {
  return <i className={`tp-ring ${st}`} aria-hidden="true" />;
}

// ---------- t5 Page: a morning page, prose first ----------
export function T5({ t, nav, headingRef, phone }: P) {
  const music = t.entries.filter((e) => e.field === "music").length, phil = t.entries.length - music;
  const first = t.entries[t.entries.length - 1], last = t.entries[0];
  const places = (n: number, f: string) => `${n} ${n === 1 ? "place" : "places"} in ${f}`;
  const lede = t.entries.length === 1
    ? `You started at ${first.name} ${ago(first.at)}.`
    : `You started at ${first.name} ${ago(first.at)}. Since then: ${[phil && places(phil, "philosophy"), music && places(music, "music")].filter(Boolean).join(" and ")}, most recently ${last.name}.`;
  return (
    <div className={phone ? "tp-page phone" : "tp-page"} onClick={(e) => e.stopPropagation()}>
      <button type="button" className="x" onClick={nav.closeThread}>Close</button>
      <p className="tp-date">{dayName(NOW)} evening, {NOW.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</p>
      <h2 className="tp-title" tabIndex={-1} ref={headingRef}>Your thread</h2>
      <p className="tp-lede">{lede}</p>
      {t.shown.length > 0 && (
        <section aria-label="Two to bring back">
          <h3 className="tp-h">Two to bring back</h3>
          {t.shown.map((s) => <Recall key={s.q.id} s={s} t={t} className="ruled" revealLabel="See what the map says" />)}
        </section>
      )}
      {t.kept.length > 0 && <h3 className="tp-h">What has stayed</h3>}
      <ul className="tp-prose">
        {t.kept.map((k) => (
          <li key={k.q.id}>{k.q.fact} <span className="when">· recalled {k.last ? ago(k.last.at) : ""}</span></li>
        ))}
      </ul>
      <h3 className="tp-h">Where you are</h3>
      <EntryList t={t} nav={nav} show="ideas" />
    </div>
  );
}

// ---------- t6 Strand: your thread as one strand through knots ----------
export function T6({ t, nav, headingRef }: P) {
  const [open, setOpen] = useState<string | null>(t.shown[0]?.q.school ?? null);
  const list = useRef<HTMLOListElement>(null);
  const [d, setD] = useState("");
  const tied = t.entries.filter((e) => e.kept).length;
  const loose = t.entries.filter((e) => e.due).length;
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const draw = () => {
      const pts = [...ul.querySelectorAll<HTMLElement>(".tp-knot")].map((k) => k.offsetTop + k.offsetHeight / 2);
      if (!pts.length) return;
      let p = `M 9 ${pts[0] - 22}`;
      let prev = pts[0] - 22;
      pts.forEach((y, i) => {
        const sw = i % 2 ? 15 : 3;
        p += ` C ${sw} ${prev + (y - prev) * 0.4}, ${sw} ${prev + (y - prev) * 0.6}, 9 ${y}`;
        prev = y;
      });
      p += ` C 3 ${prev + 20}, 15 ${prev + 30}, 9 ${prev + 44}`;
      setD(p);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [open, t.marked.size]);
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{tied || loose ? `${tied} ${tied === 1 ? "knot" : "knots"} tied, ${loose} working loose` : "No knots tied yet"}</p>
      <p className="tsub">Newest at the top. Pull a loose knot to tie it again.</p>
      <div className="tp-strand">
        <svg aria-hidden="true"><path d={d} /></svg>
        <ol ref={list}>
          {t.entries.map((e) => {
            const due = t.shown.find((s) => s.q.school === e.id);
            const st = due || e.due ? "loose" : e.kept ? "tied" : "plain";
            return (
              <li key={e.id}>
                <button type="button" className="tp-srow" onClick={() => (due ? setOpen(open === e.id ? null : e.id) : goTo(nav, e.field, e.id))} aria-expanded={due ? open === e.id : undefined}>
                  <span className={`tp-knot ${st}`} aria-hidden="true" />
                  <span className="nm">{e.name}<small>{topicName(e.field)} · {ago(e.at)}</small></span>
                  <span className="ct">{st === "loose" ? "loose" : st === "tied" ? "tied" : ""}</span>
                </button>
                {due && open === e.id && <Recall s={due} t={t} kicker={false} className="inrow" />}
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

// ---------- t7 Timeline: the panel lists; the band along the bottom (stage.tsx) holds the days ----------
export function T7({ t, nav, headingRef, phone }: P) {
  const [open, setOpen] = useState<string | null>(null);
  if (!phone) return <T7Sheet t={t} nav={nav} headingRef={headingRef} />;
  // phone: the days as a column, today in the middle with what's due
  const days = timelineDays(t);
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{keptLine(t)}</p>
      <ol className="tp-vtl">
        {days.map((d) => (
          <li key={d.key} className={d.today ? "today" : d.future ? "future" : undefined}>
            <span className="dl">{d.today ? "Today" : d.label}</span>
            <div>
              {d.opened.map((e) => <p key={e.id} className="op">{e.name}<small>{topicName(e.field)}</small></p>)}
              {d.today && t.shown.map((s) => (
                <div key={s.q.id}>
                  <button type="button" className="op due" onClick={() => setOpen(open === s.q.id ? null : s.q.id)} aria-expanded={open === s.q.id}>{s.q.schoolName}<small>to recall</small></button>
                  {open === s.q.id && <Recall s={s} t={t} kicker={false} className="inrow" />}
                </div>
              ))}
              {d.back.map((s) => <p key={s.q.id} className="op back">{s.q.schoolName}<small>comes back</small></p>)}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
/** Laptop: your own days as a sheet along the bottom, the globe still above it. Each school you opened steps up a
 * row, so names never collide; what comes back sits to the right of today. */
function T7Sheet({ t, nav, headingRef }: P) {
  const [open, setOpen] = useState(false);
  const start = new Date(2026, 11, 1).getTime();
  const DAYS = 24, X0 = 40, W = 900;
  const x = (d: Date) => X0 + ((d.getTime() - start) / 864e5 / DAYS) * W;
  const opened = [...t.entries].reverse();
  const days = timelineDays(t);
  const back = days.flatMap((d) => d.back);
  const due = t.shown.filter((s) => !t.marked.has(s.q.id));
  const cur = due[0] ?? t.shown[t.shown.length - 1];
  const AX = 206, todayX = x(NOW);
  return (
    <section className="tp-sheet" aria-label="Your thread" onClick={(e) => e.stopPropagation()}>
      <div className="tp-sheet-tl">
        <svg width="960" height="250" aria-hidden="true">
          <line x1={X0 - 10} x2={X0 + W + 10} y1={AX} y2={AX} className="ax" />
          {Array.from({ length: DAYS + 1 }, (_, i) => <line key={i} x1={X0 + (i * W) / DAYS} x2={X0 + (i * W) / DAYS} y1={AX - 3} y2={AX + 3} className="tk" />)}
          {opened.map((e, i) => { const ex = x(new Date(e.at)); return <line key={e.id} x1={ex} x2={ex} y1={34 + i * 21} y2={AX} className="stem" />; })}
          <line x1={todayX} x2={todayX} y1={AX - 16} y2={AX + 8} className="today" />
        </svg>
        {opened.map((e, i) => (
          <button key={e.id} type="button" className="tp-st" style={{ left: x(new Date(e.at)), top: 24 + i * 21 }} onClick={() => goTo(nav, e.field, e.id)}>
            <i className={e.due ? "due" : e.kept ? "kept" : undefined} aria-hidden="true" />{e.name}
          </button>
        ))}
        {back.map((b, i) => (
          <p key={b.q.id} className="tp-st back" style={{ left: x(b.due), top: 24 + i * 21 }}>
            <i aria-hidden="true" />{b.q.schoolName}<small>{shortDay(b.due)}</small>
          </p>
        ))}
        <p className="tp-sdl" style={{ left: X0 }}>1 Dec</p>
        <p className="tp-sdl" style={{ left: X0 + W }}>24 Dec</p>
        <button type="button" className="tp-today" style={{ left: todayX, top: AX + 12 }} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          Today{due.length ? ` · ${due.length} to recall` : ""}
        </button>
        {open && cur && (
          <div className="tp-pop sheet" style={{ left: Math.max(10, todayX - 176) }}>
            <Recall key={cur.q.id} s={cur} t={t} typed={false} />
          </div>
        )}
      </div>
      <div className="tp-sheet-side">
        <button type="button" className="x" onClick={nav.closeThread}>Close</button>
        <h2 className="sec" tabIndex={-1} ref={headingRef}>Your thread</h2>
        <p className="tsum">{keptLine(t)}</p>
        <p className="tsub">{startedLine(t)}</p>
        <p className="legend tp-legend" aria-hidden="true">
          <span><i className="tp-sk kept" />recalled</span><span><i className="tp-sk due" />to recall</span><span><i className="tp-sk back" />comes back</span>
        </p>
      </div>
    </section>
  );
}

export function timelineDays(t: Thread) {
  const out: { key: string; date: Date; label: string; today: boolean; future: boolean; opened: Entry[]; back: Sched[] }[] = [];
  const start = new Date(2026, 11, 1);
  const shownIds = new Set(t.shown.map((s) => s.q.id));
  // next ask per school after today (the first future question of each)
  const nextBySchool = new Map<string, Sched>();
  const tomorrow = new Date(2026, 11, 11, 9);
  for (const s0 of [...t.sched].sort((a, b) => a.due.getTime() - b.due.getTime())) {
    const s = s0.due < tomorrow && s0.due > NOW ? { ...s0, due: tomorrow } : s0;
    if (s.due > NOW && !nextBySchool.has(s.q.school) && !t.shown.some((x) => x.q.school === s.q.school && !t.marked.has(x.q.id))) nextBySchool.set(s.q.school, s);
  }
  for (let i = 0; i < 16; i++) {
    const date = new Date(start.getTime() + i * 864e5);
    const same = (d: Date) => d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth() && d.getDate() === date.getDate();
    const opened = t.entries.filter((e) => same(new Date(e.at))).reverse();
    const back = [...nextBySchool.values()].filter((s) => same(s.due) && !shownIds.has(s.q.id));
    const today = same(NOW), future = date > NOW && !today;
    if (!opened.length && !back.length && !today) continue;
    out.push({ key: date.toISOString(), date, label: shortDay(date), today, future, opened, back });
  }
  return out;
}

// ---------- t8 Deck: flip a card, sort it into a pile ----------
export function T8({ t, nav, headingRef }: P) {
  const [flipped, setFlipped] = useState(false);
  const left = t.shown.filter((s) => !t.marked.has(s.q.id));
  const cur = left[0];
  const kept = t.kept.length;
  const back = t.sched.filter((s) => s.due > t.now && s.asks.length > 0 && s.last?.mark !== "got").length;
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{keptLine(t)}</p>
      {cur ? (
        <div className="tp-deck" key={cur.q.id}>
          <div className="tp-stack" aria-hidden="true"><span /><span /></div>
          <div className={`tp-cardf ${flipped ? "flipped" : ""}`}>
            <div className="face front" aria-hidden={flipped}>
              <p className="tp-kick">{topicName(cur.q.field)} · {cur.q.schoolName}</p>
              <p className="tp-q">{cur.q.ask}</p>
              <button type="button" className="tp-go" onClick={() => setFlipped(true)} tabIndex={flipped ? -1 : 0}>Turn it over</button>
              <button type="button" className="tp-skip" onClick={() => t.skip(cur.q.id)} tabIndex={flipped ? -1 : 0}>Not now</button>
            </div>
            <div className="face back" aria-hidden={!flipped}>
              <p className="tp-kick">{cur.q.ask}</p>
              {flipped && <AnswerBody s={cur} />}
            </div>
          </div>
          {flipped && <Marks s={cur} t={t} className="under" />}
          <p className="tp-left">{left.length === 1 ? "Last card today" : `${left.length} cards today`}</p>
        </div>
      ) : (
        <div className="tp-deck empty"><p className="tp-quiet">No cards today. {t.nextDue ? `The next one turns up ${whenBack(t.nextDue.due)}.` : ""}</p></div>
      )}
      {kept + back > 0 && <div className="tp-piles" aria-label="Your piles">
        <div><span className="pile" aria-hidden="true">{Array.from({ length: Math.min(kept, 6) }, (_, i) => <i key={i} />)}</span><b>Kept</b><small>{kept} {kept === 1 ? "card" : "cards"}</small></div>
        <div><span className="pile soft" aria-hidden="true">{Array.from({ length: Math.min(back, 6) }, (_, i) => <i key={i} />)}</span><b>Coming back</b><small>{back} {back === 1 ? "card" : "cards"}</small></div>
      </div>}
      <details className="tp-more">
        <summary>What you’re in the middle of</summary>
        <EntryList t={t} nav={nav} show="ideas" />
      </details>
    </>
  );
}
// re-key the flip state per card
export function T8Keyed(p: P) {
  const left = p.t.shown.filter((s) => !p.t.marked.has(s.q.id));
  return <T8 key={left[0]?.q.id ?? "none"} {...p} />;
}

// ---------- t9 Talk: the thread asks like a person would ----------
export function T9({ t, nav, headingRef }: P) {
  const [shown, setShown] = useState<string[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const past = t.answers.filter((a) => a.at < NOW.toISOString()).slice(-3);
  const qs = t.shown;
  const upTo = qs.findIndex((s) => !t.marked.has(s.q.id));
  const visible = upTo === -1 ? qs : qs.slice(0, upTo + 1);
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <ol className="tp-talk">
        {past.map((a, i) => {
          const s = t.schedOf(a.q);
          if (!s) return null;
          return <li key={i} className="past"><span className="when">{ago(a.at)} ·</span> {s.q.ask} <em>{a.mark === "got" ? "You had it." : a.mark === "partly" ? "You had part of it." : "Not yet."}</em></li>;
        })}
        {visible.map((s, i) => {
          const done = t.marked.get(s.q.id);
          const open = shown.includes(s.q.id) || !!done;
          return (
            <li key={s.q.id} className="turn">
              <p className="me">
                {i === 0 ? `Last ${dayName(new Date(s.q.opened))} you were in ${s.q.schoolName}. ` : `And one from ${topicName(s.q.field).toLowerCase()}. `}
                <b>{s.q.ask}</b>
              </p>
              {!open ? (
                <form className="you" onSubmit={(e) => { e.preventDefault(); setShown((x) => [...x, s.q.id]); }}>
                  <input type="text" name="reply" autoComplete="off" spellCheck={false} aria-label="Your answer (optional, not kept)" placeholder="Answer, or just think it…" />
                  <button type="submit" className="tp-go">Show me</button>
                  <button type="button" className="tp-skip" onClick={() => t.skip(s.q.id)}>Not now</button>
                </form>
              ) : (
                <div className="me ans">
                  <AnswerBody s={s} />
                  {!done ? <><p className="ask2">How close were you?</p><Marks s={s} t={t} /></> : <Marked s={s} t={t} />}
                </div>
              )}
            </li>
          );
        })}
        {qs.length > 0 && qs.every((s) => t.marked.has(s.q.id)) && (
          <li className="turn"><p className="me">That’s all for today. {t.nextDue ? `I’ll ask about ${t.nextDue.q.schoolName} ${whenBack(t.nextDue.due)}.` : ""}</p></li>
        )}
      </ol>
      <button type="button" className="tp-foot" aria-expanded={listOpen} onClick={() => setListOpen((o) => !o)}>
        <span>{keptLine(t)}</span><span className="ct">{t.entries.length} started</span>
      </button>
      {listOpen && <EntryList t={t} nav={nav} show="ideas" />}
    </>
  );
}

// ---------- t10 Ledger: each school sits under Fading, Still with you, or Not asked yet ----------
export function T10({ t, nav, headingRef }: P) {
  const [open, setOpen] = useState<string | null>(null);
  const shownSchools = new Set(t.shown.map((s) => s.q.school));
  const fading = t.entries.filter((e) => shownSchools.has(e.id) && t.shown.some((s) => s.q.school === e.id && !t.marked.has(s.q.id)));
  const kept = t.entries.filter((e) => !fading.includes(e) && (e.kept || t.shown.some((s) => s.q.school === e.id && t.marked.get(s.q.id) === "got")));
  const rest = t.entries.filter((e) => !fading.includes(e) && !kept.includes(e));
  const Row = ({ e }: { e: Entry }) => {
    const s = t.shown.find((x) => x.q.school === e.id);
    const isOpen = !!s && open === e.id && fading.includes(e);
    return (
      <li>
        <button type="button" onClick={() => (s && fading.includes(e) ? setOpen(isOpen ? null : e.id) : goTo(nav, e.field, e.id))} aria-expanded={s && fading.includes(e) ? isOpen : undefined}>
          <span className="nm">{e.name}<small>{fading.includes(e) && s ? s.q.ask : `${topicName(e.field)} · ${pipText(e, t.now)}`}</small></span>
          <Pips e={e} now={t.now} />
        </button>
        {isOpen && s && <RecallNoAsk s={s} t={t} />}
      </li>
    );
  };
  return (
    <>
      <Head nav={nav} headingRef={headingRef} />
      <p className="tsum">{[kept.length && `${kept.length} still with you`, fading.length && `${fading.length} fading`, rest.length && `${rest.length} not asked yet`].filter(Boolean).join(" · ")}</p>
      {fading.length > 0 && (<><h3 className="tkick">Fading</h3><ul className="tp-ledger fading">{fading.map((e) => <Row key={e.id} e={e} />)}</ul></>)}
      {kept.length > 0 && <><h3 className="tkick">Still with you</h3><ul className="tp-ledger">{kept.map((e) => <Row key={e.id} e={e} />)}</ul></>}
      {rest.length > 0 && <><h3 className="tkick">Not asked yet</h3><ul className="tp-ledger">{rest.map((e) => <Row key={e.id} e={e} />)}</ul></>}
    </>
  );
}
/** The ledger shows the question in the row already, so this is just reveal and mark. */
function RecallNoAsk({ s, t }: { s: Sched; t: Thread }) {
  const [shown, setShown] = useState(false);
  const done = t.marked.has(s.q.id);
  return (
    <div className="tp-recall inrow">
      {!shown && !done && (
        <div className="tp-row">
          <button type="button" className="tp-go" onClick={() => setShown(true)}>Show the answer</button>
          <button type="button" className="tp-skip" onClick={() => t.skip(s.q.id)}>Not now</button>
        </div>
      )}
      {(shown || done) && <AnswerBody s={s} />}
      {shown && !done && <Marks s={s} t={t} />}
      {done && <Marked s={s} t={t} />}
    </div>
  );
}

export const PANELS = { t1: T1, t2: T2, t3: T3, t4: T4, t5: T5, t6: T6, t7: T7, t8: T8Keyed, t9: T9, t10: T10, t11: T11 } as const;
