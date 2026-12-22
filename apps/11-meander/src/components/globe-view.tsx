"use client";

// Desktop: the field as a globe you spin (L65–L67, A4), the list of groups on the left, and the card or the
// "Your thread" panel on the right. Topics and Your thread sit in the side menu behind the icon, top left.
// DOM order is Tab order: the header, the list, the globe, the card.
import { useCallback, useEffect, useRef, useState } from "react";
import { splitName, themeSummary } from "@/lib/content";
import { R, centre, type Vec3 } from "@/lib/globe";
import { SchoolSections, ThinkerSections } from "./card-parts";
import { ThreadPanel } from "./thread-panel";
import { Mark } from "./mark";
import { MenuBar } from "./menu-bar";
import { MenuButton, SideMenu, TopicButton } from "./side-menu";
import { TimelineView } from "./timeline-view";
import { FirstPage, Knot } from "./skeleton";
import type { Nav } from "./meander";
import { GlobeIndex, SpinGlobe } from "./spin-globe";
import { RecallLine } from "./recall-line";

const W = 1440, H = 900;
/** Where labels must not go: the header band, the list on the left (overview only) and the card (when open). */
const HEADER = { x: 0, y: 0, w: W, h: 84 };
const LIST = { x: 30, y: 96, w: 290, h: 780 };
const CARD = { x: 990, y: 0, w: 450, h: H };
/** critic 2–4: on the overview the globe sits with equal space either side, between the right edge of the list's
 * visible text (measured per topic; 274, the list's box, until then) and the stage's right edge, and a little bigger. */
const OVERVIEW_R = 384, OVERVIEW_Y = 488;
const overviewAt = (edge: number) => ({ C: [Math.round((edge + W) / 2), OVERVIEW_Y] as [number, number], R: OVERVIEW_R });

/** A scrolling card fades at its bottom edge while there is more below (critic 5). */
function useScrollFade() {
  return useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const update = () => el.classList.toggle("more", el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => { el.removeEventListener("scroll", update); ro.disconnect(); };
  }, []);
}

export function GlobeView({ nav }: { nav: Nav }) {
  const { focus, thinker, threadOpen, inside, pick, states, view, field } = nav;
  const { getSchool, getThinker, metaLine, words } = field;
  const timeline = view === "timeline";
  const hasCard = !!focus || threadOpen;
  const showThinker = !!focus && !!thinker && !threadOpen;
  const C = centre(hasCard);
  const school = focus ? getSchool(focus) : undefined;
  const thinkerData = thinker ? getThinker(thinker) : undefined;
  const showList = !hasCard && !timeline && !inside;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  // whichever opened the menu (the icon or the topic name) gets focus back when it closes
  const opener = useRef<HTMLElement | null>(null);
  const toggleMenu = (e: React.MouseEvent<HTMLElement>) => { opener.current = e.currentTarget; setMenuOpen((o) => !o); };
  const fade = useScrollFade();
  const stageRef = useRef<HTMLDivElement>(null);
  const titleH1 = useRef<HTMLHeadingElement>(null);
  const thinkerH = useRef<HTMLHeadingElement>(null);
  const threadH = useRef<HTMLHeadingElement>(null);
  // the list's hovered or open group lights its schools; a click on it turns the globe there. Both belong to one topic
  // (F8: a topic always opens at its own starting view, not turned to the last topic's group).
  const [grp, setPickState] = useState<{ field: string; id: string | null }>({ field: field.id, id: null });
  const picked = grp.field === field.id ? grp.id : null;
  const setPicked = (id: string | null) => setPickState({ field: field.id, id });
  const [turn, setTurnTo] = useState<{ v: Vec3; n: number; field: string } | null>(null);
  const [edge, setEdge] = useState<{ field: string; x: number } | null>(null);
  // with Your thread open the globe takes the place it takes beside a school's card (Y11), so panel and globe sit side
  // by side instead of the panel covering the globe's right side
  const overview = overviewAt(edge?.field === field.id ? edge.x : 274);
  // critic r4: the overview's size and height there, so its top clears the Globe and Timeline tabs
  const beside = { C: [C[0], OVERVIEW_Y] as [number, number], R: OVERVIEW_R };
  const turnTo = turn?.field === field.id ? turn : null;

  // Re-measure (timeline, knot) when fonts arrive or the window changes (e.g. from phone width to desktop).
  const [tick, setTick] = useState(0);
  // After a click turns the globe, a new label can land under the resting pointer; no hover look until it moves.
  const [still, setStill] = useState(false);
  // An open school's neighbour under the pointer or keyboard focus: its reason shows under the globe (F2, L56).
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setTick((t) => t + 1));
    const onResize = () => setTick((t) => t + 1);
    window.addEventListener("resize", onResize);
    return () => { alive = false; window.removeEventListener("resize", onResize); };
  }, []);

  // Move keyboard focus to what just opened, so Tab continues from there into the card.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    // On the timeline the clicked bar keeps keyboard focus, so arrow keys carry on along the bars.
    const el = threadOpen ? threadH.current : showThinker ? thinkerH.current : focus && !timeline ? titleH1.current : null;
    if (el && el.getClientRects().length) el.focus({ preventScroll: true });
  }, [focus, showThinker, thinker, threadOpen]); // eslint-disable-line react-hooks/exhaustive-deps -- runs on what opened, not on a view switch

  // Stepping inside and back: keyboard focus follows (the list of ideas in, so Tab reaches idea 1 next, the "step inside" button out, the idea
  // just closed when its Back button had focus), and the live region says where you are.
  const said = inside && school
    ? pick !== null && school.themes[pick]
      ? `${words.ideaKick} ${pick + 1} of ${school.themes.length}: ${school.themes[pick].name}. ${themeSummary(school.themes[pick])}`
      : `Inside ${splitName(school.name).short}: ${school.themes.length} ${words.ideas}`
    : "";
  const was = useRef({ inside, pick, focus });
  useEffect(() => {
    const prev = was.current;
    was.current = { inside, pick, focus };
    const stage = stageRef.current;
    if (!stage || !stage.getClientRects().length || !school || prev.focus !== focus) return;
    const ideaBtn = (i: number) => stage.querySelectorAll<HTMLButtonElement>(".idea > button")[i];
    if (inside && !prev.inside) stage.querySelector<HTMLElement>(".ideas-k")?.focus({ preventScroll: true });
    else if (!inside && prev.inside) stage.querySelector<HTMLElement>(timeline ? `.tb[data-id="${focus}"]` : ".card .enter-card")?.focus({ preventScroll: true });
    else if (inside && pick === null && prev.pick !== null && !document.activeElement?.closest(".idea")) ideaBtn(prev.pick)?.focus({ preventScroll: true });
  }, [inside, pick, focus, school]); // eslint-disable-line react-hooks/exhaustive-deps -- the view only picks where focus lands

  // F4: closing a school (Esc, the logo, empty space) gives keyboard focus back to its dot, or to the globe if the dot
  // has gone round the back, instead of dropping it on the page.
  const lastFocus = useRef(focus);
  useEffect(() => {
    const prev = lastFocus.current;
    lastFocus.current = focus;
    if (!prev || focus || timeline) return;
    const id = requestAnimationFrame(() => {
      const a = document.activeElement;
      if (a && a !== document.body) return; // focus is somewhere real already (a school still on the globe, the menu)
      const stage = stageRef.current;
      (stage?.querySelector<HTMLElement>(`.globe.spin button.n[data-id="${prev}"]`) ?? stage?.querySelector<HTMLElement>(".globe.spin"))?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [focus, timeline]);

  const whyNode = (() => {
    if (!focus || !hovered) return null;
    const n = field.neighbours(focus).find((m) => m.school.id === hovered);
    const text = n ? n.link.reason || n.reason : "";
    return n && text ? { label: splitName(n.school.name).short, text } : null;
  })();

  const titleEl = school && (
    // The whole title steps inside on a click; keyboard users get the "step inside" button under it.
    <div className={showThinker || !school.themes.length ? "title" : "title can-enter"} style={{ left: C[0], top: C[1] }} onClick={showThinker ? undefined : nav.stepInside}>
      <i className="here" aria-hidden="true" />
      <h1 tabIndex={-1} ref={titleH1} aria-label={school.name}>{splitName(school.name).short}</h1>
      {/* critic 5: the card's "Step inside" is the one way in by keyboard; a click on the title still steps inside */}
      <p>{metaLine(school)}</p>
      {/* The open thinker hangs under the title on a short brass thread, however tall the title is. */}
      {showThinker && thinkerData && (
        <div className="sat" aria-hidden="true">
          <i />{thinkerData.name}
        </div>
      )}
    </div>
  );

  const onStageClick = (e: React.MouseEvent) => {
    if (inside) return;
    if ((e.target as Element).closest("button, .card, .title, .sat, .gindex")) return;
    if (focus || threadOpen) nav.overview();
  };
  const openFromGlobe = (id: string) => { setStill(true); setHovered(null); setPicked(null); nav.openSchool(id); };

  return (
    <div className="desk">
      {/* Clicking empty space returns to the overview; Esc and the logo do the same for keyboard users. */}
      <div
        className={["stage", timeline && "tl", still && "still", field.dense && showThinker && "sat-open", inside && school && "inside", inside && pick !== null && "has-pick"].filter(Boolean).join(" ")}
        ref={stageRef}
        onClick={onStageClick}
        onMouseMove={still ? () => setStill(false) : undefined}
      >
        <header>
          <MenuButton ref={menuBtn} open={menuOpen} onClick={toggleMenu} />
          <button type="button" className="wm" translate="no" title="Back to the whole field" aria-label="Meander, back to the whole field" onClick={nav.overview}>
            <Mark />Meander
          </button>
          <TopicButton name={field.words.field} open={menuOpen} onClick={toggleMenu} />
          <MenuBar nav={nav} />
        </header>
        {/* T188: not beside an open school's card */}
        {!timeline && !inside && !focus && <RecallLine nav={nav} />}

        {showList && (
          <GlobeIndex key={`list-${field.id}`} field={field} states={states} onPick={setPicked} onEdge={(x) => setEdge({ field: field.id, x })} onOpen={openFromGlobe} onTurn={(v) => setTurnTo((t) => ({ v, n: (t?.n ?? 0) + 1, field: field.id }))} />
        )}

        <SpinGlobe
          key={field.id}
          field={field} focus={focus} states={states} onOpen={openFromGlobe} onHover={setHovered}
          C={C} R={R} overview={threadOpen ? beside : overview} W={W} H={H} inert={inside || timeline} picked={focus ? null : picked} turnTo={turnTo} idPrefix="desk"
          fixed={[HEADER, ...(hasCard ? [CARD] : []), ...(showList ? [LIST] : [])]}
        >
          {titleEl}
        </SpinGlobe>

        <TimelineView nav={nav} hasCard={hasCard} tick={tick} />

        {school && !showThinker && school.themes.length > 0 && (
          <div className="skel" inert={!inside}>
            {/* the globe's lines dim to nothing behind the knot and the first page */}
            <div className="pool" aria-hidden="true" />
            <div className="veil" aria-hidden="true" />
            <Knot key={school.id} school={school} nav={nav} tick={tick} />
            <FirstPage key={`p-${school.id}`} school={school} nav={nav} />
          </div>
        )}
        <p className="sr-only" aria-live="polite">{said}</p>
        {/* F2 (L56): a hovered or focused neighbour's full reason, one quiet line under the globe */}
        {whyNode && !inside && !timeline && (
          <p className="why-line" style={{ left: C[0] }} aria-hidden="true">
            <b>{whyNode.label}</b> {whyNode.text}
          </p>
        )}

        {threadOpen ? (
          <aside className="card yt-card" id="thread-panel" aria-label="Your thread">
            <ThreadPanel nav={nav} headingRef={threadH} />
          </aside>
        ) : showThinker && thinkerData ? (
          <aside className="card" key={`t-${thinker}`} aria-label={thinkerData.name} ref={fade}>
            <ThinkerSections thinker={thinkerData} nav={nav} headingRef={thinkerH} />
          </aside>
        ) : school ? (
          <aside className="card" key={`s-${focus}`} aria-label={school.name} inert={inside} ref={fade}>
            {/* slice 2 critic gap 6: the card carries the school's name in both views; on the timeline it lists the neighbours too (F4) */}
            <SchoolSections school={school} nav={nav} titled near={timeline} />
          </aside>
        ) : null}
      </div>
      <SideMenu nav={nav} open={menuOpen} onClose={() => setMenuOpen(false)} returnTo={opener} />
    </div>
  );
}
