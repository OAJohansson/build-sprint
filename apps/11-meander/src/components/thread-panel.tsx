"use client";

// Your thread (L75–L76): the T11 Strand ledger. Every school you've opened, in every topic, sits on one strand in three
// stretches: Fading (a dotted line, open-ring knots), Still with you (a solid line, tied knots) and Not asked yet (a
// faint line, plain dots). Today's questions (at most two, T151) sit on their schools' rows: the open one stands alone
// at the size of a heading, the second waits as its school's name, and "Not now" hands the turn on. A reveal shows the
// sourced answer, a mark moves the schedule (recall.ts), and "Got it" moves the school up to Still with you, where its
// knot pulls tight once (the panel's only motion). Laptop and phone share it.
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { Nav } from "./meander";
import { reasonFor, splitName, type Source } from "@/lib/content";
import { nextFromHere } from "@/lib/next";
import { threadProgress } from "@/lib/progress";
import { threadInputs } from "./card-parts";
import { asksAbout, backIn, openedWhen, type Mark, type Standing } from "@/lib/recall";
import type { RecallQuestion } from "@/lib/recall-questions";
import type { ThreadEntry, TodayQ } from "@/lib/thread";
import { useThread } from "@/lib/use-thread";

const LABEL: Record<Standing, string> = { fading: "Fading", kept: "Still with you", "not-asked": "Not asked yet" };
const KNOT: Record<Standing, string> = { fading: "loose", kept: "tied", "not-asked": "plain" };
/** Long stretches fold (L76): Still with you after 5, Not asked yet after 3; Fading never does. */
const FOLD: Record<Standing, number> = { fading: Infinity, kept: 5, "not-asked": 3 };
const EMPTY = "Wander a bit. The thread will ask about what you open.";
const MARKS: { m: Mark; label: string }[] = [
  { m: "got", label: "Got it" },
  { m: "partly", label: "Partly" },
  { m: "notyet", label: "Not yet" },
];

type P = { nav: Nav; headingRef?: React.Ref<HTMLHeadingElement>; phone?: boolean };

/** The whole panel's contents: a header that stays put, and the list that scrolls under it. */
export function ThreadPanel({ nav, headingRef, phone = false }: P) {
  const { thread, now, mark } = useThread();
  const askable = (e: ThreadEntry) => (e.today && !e.today.done ? e.today : undefined);
  const [open, setOpen] = useState<string | null>(() => { const t = thread.today.find((x) => !x.done); return t ? keyOf(t) : null; });
  const [just, setJust] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [unfolded, setUnfolded] = useState<Partial<Record<Standing, boolean>>>({});
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const box = useRef<HTMLDivElement>(null);
  const focusTo = useRef<string | null>(null);
  const [paths, setPaths] = useState<{ st: Standing; d: string }[]>([]);

  // After a mark or "Not now" the buttons you pressed are gone: the next question opens and takes focus; with none
  // left, focus follows the school wherever it now sits.
  const act = useCallback((e: ThreadEntry, m: Mark | "skip") => {
    const t = e.today;
    if (!t) return;
    mark(t.q.id, m);
    if (m === "got") { setJust(e.key); setSaid(`${e.name} moved to Still with you.`); }
    else if (m !== "skip") setSaid(`${e.name} stays under Fading.`);
    const next = thread.today.find((x) => x !== t && !x.done);
    focusTo.current = next ? keyOf(next) : e.key;
    setOpen(next ? keyOf(next) : null);
  }, [mark, thread.today]);

  const fold = (st: Standing, n: number) => !unfolded[st] && n > FOLD[st] + 1;
  const layoutKey = thread.groups.map((g) => `${g.st}:${g.es.map((e) => e.key).join(",")}`).join("|") + `|${open}|${JSON.stringify(unfolded)}|${thread.today.map((t) => t.done).join()}`;
  useLayoutEffect(() => {
    if (focusTo.current) { rows.current.get(focusTo.current)?.focus(); focusTo.current = null; }
    const el = box.current;
    if (!el) return;
    const draw = () => {
      // knot centres in the box's own (unscaled) coordinates
      const pts: { y: number; st: Standing }[] = [];
      el.querySelectorAll<HTMLElement>(".yt-knot").forEach((k) => {
        let y = k.offsetHeight / 2, n: HTMLElement | null = k;
        while (n && n !== el) { y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
        pts.push({ y, st: (k.dataset.st as Standing) ?? "not-asked" });
      });
      if (!pts.length) { setPaths([]); return; }
      const X = 9;
      const seg = (a: number, b: number, i: number) => {
        const sw = i % 2 ? X + 6 : X - 6;
        return `M ${X} ${a} C ${sw} ${a + (b - a) * 0.4}, ${sw} ${a + (b - a) * 0.6}, ${X} ${b}`;
      };
      // each piece takes the look of the stretch it runs into, so a label and its stretch start together
      const out: { st: Standing; d: string }[] = [{ st: pts[0].st, d: seg(0, pts[0].y, 1) }];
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

  const fading = thread.groups.some((g) => g.st === "fading");
  // Sublines only where they tell you something: what you just marked, a fading school's next turn, and when a
  // not-asked school was opened. Kept rows carry none, and today's second question shows just its name until its turn.
  const sub = (e: ThreadEntry): string | null => {
    const t = e.today;
    if (t?.done === "got") return `${e.topic} · recalled today, ${backIn(t.state.dueDay, now)}`;
    if (t?.done === "partly" || t?.done === "notyet") return `${e.topic} · ${t.done === "partly" ? "partly" : "not yet"}, ${backIn(t.state.dueDay, now)}`;
    if (e.standing === "fading") {
      if (t && !t.done) return null;
      if (t?.done === "skip") return `${e.topic} · asks again next time`;
      return e.nextDay ? `${e.topic} · ${backIn(e.nextDay, now)}` : null;
    }
    if (e.standing === "kept") return null;
    return `${e.topic} · opened ${openedWhen(e.openedAt, now)}`;
  };

  const head = (
    <div className="yt-head">
      <button type="button" className="x" onClick={nav.closeThread}>Close</button>
      <h2 className="sec" tabIndex={-1} ref={headingRef}>Your thread</h2>
      {thread.entries.length > 0 && !thread.anyKept && !fading && <p className="tsum">Nothing recalled yet</p>}
      {thread.entries.length > 0 && !fading && thread.next && <p className="tsub">The thread {asksAbout(thread.next.name, thread.next.day, now)}.</p>}
    </div>
  );

  if (!thread.entries.length) {
    return (
      <>
        {head}
        <div className="yt-sl empty">
          <svg aria-hidden="true"><path className="not-asked" d="M 9 0 C 3 14, 15 26, 9 40 C 5 50, 11 56, 8 62" /></svg>
          <p className="pending">{EMPTY}</p>
        </div>
      </>
    );
  }

  return (
    <>
      {head}
      <ScrollArea phone={phone}>
        <p className="sr-only" aria-live="polite">{said}</p>
        <div className="yt-sl" ref={box}>
          <svg aria-hidden="true">{paths.map((p, i) => <path key={i} className={p.st} d={p.d} />)}</svg>
          {thread.groups.map((g) => {
            const folded = fold(g.st, g.es.length);
            const shown = folded ? g.es.slice(0, FOLD[g.st]) : g.es;
            return (
              <section key={g.st} aria-label={LABEL[g.st]}>
                <h3 className="tkick">{LABEL[g.st]}</h3>
                <ol>
                  {shown.map((e) => {
                    const t = askable(e);
                    const isOpen = !!t && open === e.key;
                    const line = sub(e);
                    return (
                      <li key={e.key}>
                        <button type="button" className={`yt-row${isOpen ? " open" : ""}`}
                          ref={(b) => { if (b) rows.current.set(e.key, b); else rows.current.delete(e.key); }}
                          onClick={() => (t ? setOpen(isOpen ? null : e.key) : nav.openIn(e.field, e.id))}
                          aria-expanded={t ? isOpen : undefined}>
                          <span className={`yt-knot ${KNOT[g.st]}${just === e.key && g.st === "kept" ? " just" : ""}`} data-st={g.st} aria-hidden="true" />
                          {/* the open question already names its school, so it stands alone and leads */}
                          {isOpen && t ? <span className="nm ask">{t.q.ask}</span> : <span className="nm">{e.name}{line && <small>{line}</small>}</span>}
                        </button>
                        {isOpen && t && <Reveal key={t.q.id} t={t} onMark={(m) => act(e, m)} />}
                      </li>
                    );
                  })}
                </ol>
                {folded && (
                  <button type="button" className="yt-more" aria-label={`Show ${g.es.length - FOLD[g.st]} more ${LABEL[g.st].toLowerCase()}`}
                    onClick={() => { focusTo.current = g.es[FOLD[g.st]].key; setUnfolded((u) => ({ ...u, [g.st]: true })); }}>
                    {g.es.length - FOLD[g.st]} more
                  </button>
                )}
              </section>
            );
          })}
        </div>
        <NextFromHere nav={nav} />
      </ScrollArea>
    </>
  );
}

const keyOf = (t: TodayQ) => `${t.q.field}:${t.q.school}`;

/** The list scrolls under the header; its last 24 px fade while there is more below (L76). The phone scrolls the page. */
function ScrollArea({ phone, children }: { phone: boolean; children: React.ReactNode }) {
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el || phone) return;
    const update = () => el.classList.toggle("more", el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => { el.removeEventListener("scroll", update); ro.disconnect(); };
  }, [phone]);
  return <div className="yt-scroll" ref={ref}>{children}<div aria-hidden="true" /></div>;
}

/** The row already shows the question, so this is reveal and mark only. Typed answers aren't offered (T152). */
function Reveal({ t, onMark }: { t: TodayQ; onMark: (m: Mark | "skip") => void }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="yt-recall">
      {!shown ? (
        <div className="yt-btns">
          <button type="button" className="yt-go" onClick={() => setShown(true)}>Show the answer</button>
          <button type="button" className="yt-skip" onClick={() => onMark("skip")}>Not now</button>
        </div>
      ) : (
        <>
          <Answer q={t.q} />
          <div className="yt-marks" role="group" aria-label="How much did you have?">
            {MARKS.map(({ m, label }) => <button key={m} type="button" className="yt-mark" onClick={() => onMark(m)}>{label}</button>)}
          </div>
        </>
      )}
    </div>
  );
}

const HOSTS: Record<string, string> = { "en.wikipedia.org": "Wikipedia", "plato.stanford.edu": "Stanford Encyclopedia", "iep.utm.edu": "Internet Encyclopedia of Philosophy" };
/** "Wikipedia · House music" from a source's URL. */
function sourceLabel(s: Source): string {
  try {
    const u = new URL(s.url);
    const page = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? "").replace(/[_-]/g, " ");
    return `${HOSTS[u.host] ?? u.host} · ${page.charAt(0).toUpperCase()}${page.slice(1)}`;
  } catch { return s.url; }
}

/** The sourced answer: every right answer in one tone (L76), one line that explains it, and where it's from. */
// shortcut: the explanation and source are the first answer's only (a link question with three roots shows one reason); list each answer's reason under the names if testers ask "why the others?".
function Answer({ q }: { q: RecallQuestion }) {
  const first = q.answers[0];
  const why = q.kind === "idea" && q.recall !== "explain" ? `${first.text}: ${first.detail}` : first.detail;
  const src = first.sources[0];
  return (
    <div className="yt-ans">
      <p className="yt-names">{q.answers.map((a) => a.text).join(q.answers.some((a) => a.text.includes(",")) ? "; " : ", ")}</p>
      {why && <p className="yt-why">{why}</p>}
      {src && <a className="yt-src" href={src.url} target="_blank" rel="noreferrer">{sourceLabel(src)}</a>}
    </div>
  );
}

/** Next from here (today's panel, kept): unopened neighbours of the schools begun in the topic on show. */
// shortcut: Next from here covers the topic on show only, while the strand covers every topic (L71); mix topics here too if the owner wants one cross-topic suggestion list.
function NextFromHere({ nav }: { nav: Nav }) {
  const f = nav.field;
  const inputs = threadInputs(f);
  const begun = threadProgress(nav.progress, inputs.ideas).rows.map((r) => r.id);
  const next = nextFromHere(begun, f.links, inputs.earliest);
  if (next.mode !== "next" || !next.picks.length) return null;
  return (
    <>
      <h3 className="tkick yt-next">Next from here</h3>
      <ul className="nextl">
        {next.picks.map((p) => {
          const s = f.getSchool(p.id);
          const via = p.via ? f.getSchool(p.via) : undefined;
          if (!s) return null;
          const verb = p.link && via ? f.verbFor(p.link, via.id).replace(/\bit\b/g, splitName(via.name).short) : "";
          const why = p.link && via ? reasonFor(p.link, via.id) : "";
          return (
            <li key={p.id}>
              <button type="button" onClick={() => nav.openSchool(p.id)}>
                <i aria-hidden="true" />
                <span><b>{f.nameOf(s)}</b><small>{verb ? [verb, why].filter(Boolean).join(" · ") : f.metaLine(s)}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
