"use client";

// The timeline (#41, desktop): the same schools laid out in time on the 1440 × 900 stage, earliest at the top left,
// one row each so nothing overlaps. Hover or focus shows a school's links as quiet bone curves (L31: brass only for
// the current one); a click opens the school's card, as on the globe.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { splitName, traditionOf, type School } from "@/lib/content";
import { makeScale, timelineRows, yearLabel, type RawSpan } from "@/lib/timeline";

// Dev only (break-ui): ?timeline=worst adds a school spanning nearly everything and gives one school a very long name.
const WORST: Record<string, RawSpan> = { "worst-everything": { from: -600, to: "present" } };
const worstSchools = (schools: School[]) => [
  ...schools.map((s) => (s.id === "feminist-philosophy" ? { ...s, name: "The Very Long School of Post-Analytic Neo-Pragmatist Phenomenological Hermeneutics (Second Wave)" } : s)),
  { ...schools[0], id: "worst-everything", name: "Perennial Philosophy Across Every Tradition", dates: "c. 600 BCE–present" },
];
import { stateLabel } from "@/lib/progress";
import type { Nav } from "./meander";

const X0 = 70;
/** The axis ends at the stage's right edge, or before the card when one is open. */
const X1_FULL = 1370, X1_CARD = 950;
const TOP = 150, BOTTOM = 800;
/** Rows share the room between TOP and BOTTOM, at most 30 px each. Below ROW px a name would touch its neighbours (music
 * at about 70 genres), so rows keep ROW px and scroll inside a window from SCROLL_TOP to BOTTOM, under the pinned band
 * names and over the pinned axis (T102). */
const ROW = 22, SCROLL_TOP = 138;
const GAP = 12;
/** Band width (px) below which an era takes its short name (philosophy; music's names are the same at every width). */
const WIDE = 120;
/** The shortest bar drawn: an ended genre in the compressed band still shows one (slice 2 critic gap 2, F8). */
const MIN_BAR = 10;
/** Room kept left of a name for its link word on hover ("grew out of it"), so it never runs off the stage. */
const VERB_ROOM = 120;

/** One rule (L56): the name ends just left of the start dot. Where there is no room (the early rows), the name goes
 * right of the bar instead: after the bar's end when the span has ended (slice 2 critic gap 2: Baroque, Classical and
 * Romantic showed no bar), or just right of the dot, over its own bar, when it runs on to today. The side flips at most
 * once, at a band edge: every row from that band on has room before its dot, every row before it goes right. */
type Side = "before" | "start" | "after";

export function TimelineView({ nav, hasCard, tick }: { nav: Nav; hasCard: boolean; tick: number }) {
  const { focus, states, field } = nav;
  const { links, schools, whenOf, words, spans, eras, ticks: TICKS } = field;
  const x1 = hasCard ? X1_CARD : X1_FULL;
  const [worst, setWorst] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the dev-only flag after hydration
    if (process.env.NODE_ENV !== "production" && new URLSearchParams(location.search).get("timeline") === "worst") setWorst(true);
  }, []);
  const rows = useMemo(
    () => (worst ? timelineRows(worstSchools(schools), undefined, { ...spans, ...WORST }, eras) : timelineRows(schools, undefined, spans, eras)),
    [worst, schools, spans, eras],
  );
  const { scale, bands, end } = useMemo(() => makeScale(X0, x1, undefined, eras), [x1, eras]);
  // the first band is compressed when its years are packed far tighter than the next band's (music's 1600–1900)
  const brk = bands.length > 1 && (bands[1].from - bands[0].from) / bands[0].w > 4 * ((bands[2]?.from ?? end) - bands[1].from) / bands[1].w ? bands[1].x - 8 : null;
  const fit = Math.min(30, (BOTTOM - TOP) / Math.max(1, rows.length));
  const scrolls = fit < ROW;
  const rowH = scrolls ? ROW : fit;
  // y is measured inside the rows' window, which starts at SCROLL_TOP; when nothing scrolls it reads as before.
  const y = (i: number) => TOP - SCROLL_TOP + rowH * (i + 0.5);
  const innerH = TOP - SCROLL_TOP + rowH * rows.length + 12;
  const geo = useMemo(
    () => rows.map((r) => {
      const xs = scale(r.span.from), xe = Math.max(scale(r.span.to), xs + MIN_BAR);
      return { xs, xe, xr: r.span.roots != null ? scale(r.span.roots) : null, xt: r.span.tail != null ? scale(r.span.tail) : null };
    }),
    [rows, scale],
  );

  // Each name sits before its start dot, or just after it where there's no room.
  const labelRefs = useRef(new Map<string, HTMLSpanElement>());
  const [sides, setSides] = useState<{ key: string; map: Record<string, Side>; w: Record<string, number> } | null>(null);
  const key = `${field.id}|${x1}|${tick}`;
  useLayoutEffect(() => {
    const map: Record<string, Side> = {}, widths: Record<string, number> = {};
    const room = rows.map((r, i) => {
      const w = labelRefs.current.get(r.item.id)?.querySelector(".nm")?.scrollWidth ?? 0;
      widths[r.item.id] = w;
      return geo[i].xs - GAP - w - VERB_ROOM >= 24;
    });
    // the first band from which every row has room before its dot; rows in earlier bands go right
    let flip = 0;
    rows.forEach((r, i) => { if (!room[i]) flip = Math.max(flip, r.era + 1); });
    rows.forEach((r, i) => {
      // after the bar when the bar is short (an ended span, or the solid start of one still played); a long bar keeps
      // its name by the dot (20th-century classical's runs a century)
      const short = (!r.span.present || r.span.tail != null) && !r.span.open && geo[i].xe - geo[i].xs < 150;
      map[r.item.id] = r.era >= flip ? "before" : short ? "after" : "start";
    });
    setSides({ key, map, w: widths });
  }, [key, rows, geo]);
  const placed = sides?.key === key ? sides.map : null;
  const widths = sides?.key === key ? sides.w : null;

  // The current school: the one under the pointer or keyboard, else the open one.
  const [hovered, setHovered] = useState<string | null>(null);
  const cur = hovered ?? focus;
  const index = useMemo(() => new Map(rows.map((r, i) => [r.item.id, i])), [rows]);
  const curLinks = useMemo(
    () => (cur ? links.filter((l) => (l.from === cur || l.to === cur) && index.has(l.from) && index.has(l.to)) : []),
    [cur, index, links],
  );
  const lit = new Set(curLinks.flatMap((l) => [l.from, l.to]));
  /** Each linked row's link word, read with that row as the subject and the current one as "it". */
  const verbOf = new Map(cur ? curLinks.map((l) => [l.from === cur ? l.to : l.from, field.verbFor(l, cur)] as const) : []);

  /** A link drawn from the older school, at the moment the newer one starts (or its end, if it was over by then). */
  const curve = (from: string, to: string) => {
    const a = index.get(from)!, b = index.get(to)!;
    const ga = geo[a], gb = geo[b];
    const xA = Math.min(Math.max(gb.xs, ga.xs), ga.xt ?? ga.xe), yA = y(a);
    const xB = gb.xs, yB = y(b);
    // one soft bow out to the left, so a link between schools that start close together still reads as a thread
    const bow = 14 + Math.abs(yB - yA) * 0.18;
    const cx = Math.min(xA, xB) - bow, cy = (yA + yB) / 2;
    return `M${xA.toFixed(1)} ${yA.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${xB.toFixed(1)} ${yB.toFixed(1)}`;
  };

  // Music only: its solid bars are a genre's years, or its first ten when it is still played (livingAfter); philosophy's
  // tails mean something else (a living tradition after its classical period) and its key stays for a later round.
  const legend = field.id !== "music" ? [] : [
    ...(rows.some((r) => r.span.tail != null) ? [{ cls: "bar", text: "its years (the first ten, if still played)" }, { cls: "tail", text: "still played" }] : []),
    ...(rows.some((r) => r.span.roots != null) ? [{ cls: "roots", text: "roots" }] : []),
  ];

  // Slice 2 critic gap 4: a link curve never strikes through a name. Every name's box, as drawn, knocks the curves out
  // behind it (tight, so a curve reads as passing behind the name).
  const inner = useRef<HTMLDivElement>(null);
  const [ko, setKo] = useState<{ x: number; y: number; w: number; h: number }[]>([]);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || !curLinks.length) { setKo((o) => (o.length ? [] : o)); return; }
    const r0 = el.getBoundingClientRect(), k = r0.width / (el.offsetWidth || 1) || 1;
    const next = [...el.querySelectorAll<HTMLElement>(".tl-lb.placed")].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round((r.left - r0.left) / k) - 3, y: Math.round((r.top - r0.top) / k), w: Math.round(r.width / k) + 6, h: Math.round(r.height / k) };
    });
    setKo((o) => (JSON.stringify(o) === JSON.stringify(next) ? o : next));
  }, [curLinks, key, placed]);

  // Slice 2 critic gap 5: both scroll edges fade the same way, and only while there is more beyond them.
  const [edges, setEdges] = useState({ top: false, end: true });
  const onScroll = () => {
    const b = win.current;
    if (!b) return;
    const next = { top: b.scrollTop > 2, end: b.scrollTop + b.clientHeight < b.scrollHeight - 2 };
    setEdges((o) => (o.top === next.top && o.end === next.end ? o : next));
  };

  // An open school out of the window (opened from the globe or a link) is scrolled into view.
  const win = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = win.current, i = focus ? index.get(focus) : undefined;
    if (!scrolls || !box || i == null) return;
    const top = y(i) - rowH, bottom = y(i) + rowH;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, y(i) - box.clientHeight / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- y follows rowH and the rows, already listed
  }, [focus, scrolls, index, rowH]);

  // Arrow keys move along the bars in time order (Tab does too).
  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(e.key in keys) && e.key !== "Home" && e.key !== "End") return;
    const btns = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(".tb")];
    const at = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const next = e.key === "Home" ? 0 : e.key === "End" ? btns.length - 1 : Math.min(btns.length - 1, Math.max(0, at + keys[e.key]));
    btns[next]?.focus();
    e.preventDefault();
  };

  return (
    <div className={["timeline", cur && "has-cur"].filter(Boolean).join(" ")} inert={nav.view !== "timeline" || nav.inside}>
      <h1 className="sr-only">{words.timelineTitle}</h1>
      <svg className="tl-svg" aria-hidden="true">
        {bands.map((b, i) => (
          <g key={b.name}>
            {i % 2 === 1 && <rect x={b.x} y={TOP - 40} width={b.w} height={BOTTOM - TOP + 50} className="band" />}
            {i > 0 && <line x1={b.x} x2={b.x} y1={TOP - 40} y2={BOTTOM + 10} className="div" />}
          </g>
        ))}
        <line x1={X0} x2={x1} y1={BOTTOM + 10} y2={BOTTOM + 10} className="axis" />
        {TICKS.filter((t) => t <= end).map((t) => (
          <line key={t} x1={scale(t)} x2={scale(t)} y1={BOTTOM + 10} y2={BOTTOM + 16} className="axis" />
        ))}
        {/* a compressed first band (music's "Before 1900", L63) gets a break mark on the axis just before its end, so the
            jump in scale reads as intended (slice 2 critic gap 6) */}
        {brk != null && (
          <g className="brk">
            <rect x={brk - 3} y={BOTTOM + 4} width={5} height={12} />
            <line x1={brk - 5} y1={BOTTOM + 15} x2={brk - 1} y2={BOTTOM + 5} />
            <line x1={brk} y1={BOTTOM + 15} x2={brk + 4} y2={BOTTOM + 5} />
          </g>
        )}
      </svg>
      <ol className="tl-eras" aria-hidden="true">
        {bands.map((b) => {
          // A narrow band takes its short name (philosophy). Music's compressed "Before 1900" (L63) keeps its name at every
          // width, on two lines when it must, also beside an open card (slice 2 critic gap 6, F4).
          const text = b.w < WIDE || (hasCard && b.w < 200) ? b.short : b.name;
          const narrow = b.w < 100;
          return <li key={b.name} className={narrow ? "narrow" : undefined} style={{ left: b.x + (narrow ? 6 : 10), top: TOP - 34, maxWidth: b.w - (narrow ? 8 : 20) }}>{text}</li>;
        })}
      </ol>
      <ol className="tl-ticks" aria-hidden="true">
        {TICKS.filter((t) => t <= end).map((t) => (
          <li key={t} style={{ left: scale(t), top: BOTTOM + 22 }}>{yearLabel(t)}</li>
        ))}
      </ol>
      {/* slice 2 critic gap 2: what the bar weights mean, one quiet line (only the kinds this field draws) */}
      {legend.length > 0 && (
        <p className="tl-key" style={{ left: X0, top: BOTTOM + 52 }} aria-hidden="true">
          {legend.map((k) => <span key={k.cls}><i className={k.cls} />{k.text}</span>)}
        </p>
      )}
      {/* The rows' window: only scrolls when the rows need more room than the stage has (T102). */}
      <div
        ref={win}
        className={["tl-win", scrolls && "scrolls", scrolls && edges.top && "more-up", scrolls && edges.end && "more-down"].filter(Boolean).join(" ")}
        onScroll={onScroll}
        style={{ top: SCROLL_TOP, height: BOTTOM + 4 - SCROLL_TOP, width: scrolls ? (hasCard ? X1_CARD + 40 : 1440) : undefined }}
      >
      <div className="tl-inner" ref={inner} style={{ height: innerH }}>
      <svg className="tl-svg tl-lks" aria-hidden="true" style={{ height: innerH }}>
        <mask id="tl-ko" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height={innerH}>
          <rect width="1440" height={innerH} fill="#fff" />
          {ko.map((b, i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="4" fill="#000" />)}
        </mask>
        <g mask="url(#tl-ko)">
          {curLinks.map((l) => (
            <path key={`${l.from}-${l.to}`} className={l.type === "built" || l.type === "fused" ? "lk" : l.type === "against" ? "lk against" : "lk mixed"} d={curve(l.from, l.to)} />
          ))}
        </g>
      </svg>
      <ol className="tl-rows" onKeyDown={onKeyDown} aria-label={words.timelineList}>
        {rows.map((r, i) => {
          const s = r.item, g = geo[i], id = s.id;
          const st = states.get(id);
          const side = placed?.[id] ?? "before";
          // The bar never runs under its own name (round 4): a name right of the dot pushes the visible bar (or tail) on to
          // just past its end, and a name left of the dot cuts the faint roots line short of it.
          const lw = widths?.[id] ?? 0;
          const from = side === "start" && widths ? g.xs + GAP + lw + 8 : g.xs;
          const rootsEnd = side === "before" && widths ? g.xs - GAP - lw - 8 : g.xs;
          // a name after its bar pushes the faint tail on past the name (and its link word, when one shows)
          // shortcut: the link word's width is a fixed 110 px guess, measure it if a longer relation word is added
          const tailFrom = side === "after" && widths ? g.xe + GAP + lw + 8 + (verbOf.has(id) ? 110 : 0) : Math.max(g.xe, from);
          const cls = ["tb", st === "started" && "v", st === "explored" && "v xp", id === cur && "cur", lit.has(id) && "lit", r.span.open && "open"].filter(Boolean).join(" ");
          const when = whenOf(s);
          return (
            <li key={id}>
              <button
                type="button"
                className={cls}
                style={{ top: y(i) }}
                data-id={id}
                aria-label={`${s.name}, ${when}${stateLabel(st) ? `, ${stateLabel(st, words.allSeen)}` : ""}`}
                aria-current={id === focus ? "true" : undefined}
                onClick={(e) => { e.stopPropagation(); nav.openSchool(id); }}
                onMouseEnter={() => setHovered(id)}
                onMouseLeave={() => setHovered((h) => (h === id ? null : h))}
                onFocus={() => setHovered(id)}
                onBlur={() => setHovered((h) => (h === id ? null : h))}
              >
                {g.xr != null && rootsEnd > g.xr && <i className="roots" style={{ left: g.xr, width: rootsEnd - g.xr }} />}
                {g.xe > from && <i className="bar" style={{ left: from, width: g.xe - from }} />}
                {g.xt != null && g.xt > tailFrom && <i className="tail" style={{ left: tailFrom, width: g.xt - tailFrom }} />}
                <i className="mk" style={{ left: g.xs }} />
                <span
                  className={["tl-lb", side, placed && "placed"].filter(Boolean).join(" ")}
                  ref={(el) => { if (el) labelRefs.current.set(id, el); else labelRefs.current.delete(id); }}
                  style={{ left: side === "before" ? g.xs - GAP : side === "after" ? g.xe + GAP : g.xs + GAP, maxWidth: side === "start" ? Math.max(80, x1 - g.xs - 24) : undefined }}
                >
                  <span className="nm">
                    {splitName(s.name).short}
                    {traditionOf(s) && <small className="tag">{traditionOf(s)}</small>}
                  </span>
                  {/* F1: how a linked row relates to the current one, in the globe's words, so a later genre can't read as a parent */}
                  {verbOf.get(id) && <small className="tl-vb">{verbOf.get(id)}</small>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      </div>
      </div>
    </div>
  );
}
