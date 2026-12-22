"use client";

// Phone (under 1024 wide): one school at a time (handoff "Phone", T8). The overview is the spin globe (L67, compact:
// no pull-in) above the list of schools; the school screen follows phone.png and is unchanged by the globe (L65); the
// thinker and "Your thread" screens reuse the card's contents. Topics and Your thread sit in the side menu.
import { useEffect, useRef, useState } from "react";
import { ledeOf, splitName, traditionOf } from "@/lib/content";
import { timelineRows } from "@/lib/timeline";
import { NearList, SchoolSections, StepInside, ThinkerSections } from "./card-parts";
import { ThreadPanel } from "./thread-panel";
import { PhoneSkeleton } from "./skeleton";
import { Mark } from "./mark";
import { MenuBar } from "./menu-bar";
import { RecallLine } from "./recall-line";
import { MenuButton, SideMenu, TopicButton } from "./side-menu";
import { stateLabel } from "@/lib/progress";
import type { Nav } from "./meander";
import { SpinGlobe, groupsOf } from "./spin-globe";
import { centroid } from "@/lib/spin";
import { vec, type Vec3 } from "@/lib/globe";

export function PhoneView({ nav }: { nav: Nav }) {
  const { focus, thinker, threadOpen, inside, states, field } = nav;
  const { getSchool, getThinker, metaLine, schools, shortWhenOf, whenOf, words } = field;
  const label = (id: string) => stateLabel(states.get(id), words.allSeen);
  /** "v" for started, "v xp" for explored: a brass ring, or filled brass. */
  const mark = (id: string) => {
    const st = states.get(id);
    return st === "explored" ? "v xp" : st === "started" ? "v" : undefined;
  };
  const school = focus ? getSchool(focus) : undefined;
  const thinkerData = focus && thinker ? getThinker(thinker) : undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  const { nameOf } = field;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const toggleMenu = (e: React.MouseEvent<HTMLElement>) => { opener.current = e.currentTarget; setMenuOpen((o) => !o); };
  // L68 on the phone: with no hover, a tap on a group's heading in the list picks it (lights its schools, shows its
  // name and turns the globe to it); a second tap, or Clear under the globe, lets it go. While it is picked the globe
  // stays pinned at the top and the list scrolls so the heading sits right under it, so the members the globe has no
  // room to name are named there (critic r4).
  const [grp, setGrp] = useState<{ field: string; id: string | null; turn: { v: Vec3; n: number } | null }>({ field: field.id, id: null, turn: null });
  const picked = grp.field === field.id ? grp.id : null;
  const turnTo = grp.field === field.id ? grp.turn : null;
  const globeBox = useRef<HTMLDivElement>(null);
  const clearGroup = () => setGrp({ field: field.id, id: null, turn: turnTo });
  const pickGroup = (id: string, ids: string[]) => {
    if (picked === id) { clearGroup(); return; }
    setGrp({ field: field.id, id, turn: { v: centroid(ids.map((x) => vec(field.positions[x]))), n: (turnTo?.n ?? 0) + 1 } });
  };
  useEffect(() => {
    const box = globeBox.current, h = picked && document.querySelector<HTMLElement>(`.phone .famh button[data-group="${picked}"]`);
    if (!box || !h) return;
    const top = h.closest(".famh")!.getBoundingClientRect().top + window.scrollY - box.offsetHeight - 4;
    window.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [picked]);
  const pickedGroup = picked ? groupsOf(field).find((g) => g.id === picked) : undefined;
  const openSchool = (id: string) => { setGrp({ field: field.id, id: null, turn: null }); nav.openSchool(id); };

  // A new screen starts at the top, with keyboard focus on its heading.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = heading.current;
    if (!el || !el.getClientRects().length) return; // desktop is showing
    window.scrollTo(0, 0);
    el.focus({ preventScroll: true });
  }, [focus, thinker, threadOpen, inside, nav.view, field.id]);

  let body: React.ReactNode;
  if (threadOpen) {
    body = (
      <section className="pcard yt-pcard" style={{ position: "relative" }} aria-label="Your thread">
        <ThreadPanel nav={nav} headingRef={heading} phone />
      </section>
    );
  } else if (thinkerData) {
    body = (
      <section className="pcard" aria-label={thinkerData.name}>
        <ThinkerSections thinker={thinkerData} nav={nav} headingRef={heading} />
      </section>
    );
  } else if (school && inside) {
    body = <PhoneSkeleton key={school.id} school={school} nav={nav} headingRef={heading} />;
  } else if (school) {
    body = (
      <>
        {/* critic r2: no brass dot and no "you are here" on the phone; the screen is the school */}
        <h1 tabIndex={-1} ref={heading} aria-label={school.name} className="ph1">{splitName(school.name).short}</h1>
        <p className="meta">{metaLine(school)}</p>
        {ledeOf(school) && <p className="plede">{ledeOf(school)}</p>}
        {school.themes.length > 0 && <StepInside school={school} nav={nav} />}
        <NearList school={school} nav={nav} phone />
        <SchoolSections school={school} nav={nav} phone />
      </>
    );
  } else if (nav.view === "timeline") {
    // The phone's timeline (#41): era headings, and under each the schools in order with their span.
    const rows = timelineRows(schools, undefined, field.spans, field.eras);
    body = (
      <>
        <h1 tabIndex={-1} ref={heading} className="sr-only">{words.timelineTitle}</h1>
        {field.eras.map((e, i) => {
          const inEra = rows.filter((r) => r.era === i);
          if (!inEra.length) return null;
          return (
            <section key={e.name} className="tl-era" aria-label={e.name}>
              <h2 className="psec">{e.name}</h2>
              <ul className="field-list tlp">
                {inEra.map(({ item: s }) => {
                  const v = mark(s.id);
                  return (
                    <li key={s.id}>
                      <button type="button" className={v} onClick={() => nav.openSchool(s.id)}>
                        <i aria-hidden="true" />
                        <span>
                          <b>{nameOf(s)}</b>
                          <small>{[traditionOf(s), whenOf(s)].filter(Boolean).join(" · ")}</small>
                          {v && <span className="sr-only">, {label(s.id)}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </>
    );
  } else {
    // The overview's list under the globe (critic 4: one design for both topics): the same groups as the laptop's list
    // (genre groups for music, eras for philosophy) under thin headings, earliest first in each, with the thread
    // panel's small state markers.
    const order = new Map(timelineRows(schools, undefined, field.spans, field.eras).map((r, i) => [r.item.id, i]));
    const byTime = (a: { id: string }, b: { id: string }) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9);
    body = (
      <>
        <h1 tabIndex={-1} ref={heading} className="sr-only">{words.listTitle}</h1>
        {/* slice 2 critic r2 gap 3: the list reads as the whole map's groups, titled as on the laptop, in the phone
            timeline's look (serif group headings, the same dots and lines) */}
        <div className="gt-phone">
          <h2>{field.families.length ? "Genre groups" : "Eras"}</h2>
          <p>Tap one to find it on the globe</p>
        </div>
        {groupsOf(field).map((g) => {
          const inGroup = [...g.schools].sort(byTime);
          if (!inGroup.length) return null;
          return (
            <section key={g.id} className="fam tl-era" aria-label={g.name}>
              <h3 className="psec famh">
                <button type="button" aria-pressed={picked === g.id} data-group={g.id} onClick={() => pickGroup(g.id, g.schools.map((m) => m.id))}>
                  {g.name}<span className="sr-only">, show on the globe</span>
                </button>
              </h3>
              <ul className="field-list tlp famlist">
                {inGroup.map((s) => {
                  const v = mark(s.id);
                  return (
                    <li key={s.id}>
                      <button type="button" className={v} onClick={() => openSchool(s.id)}>
                        <i aria-hidden="true" />
                        <span>
                          <b>{nameOf(s)}</b>
                          {/* the short range, under the name (critic r3); the card keeps the full text */}
                          <small>{shortWhenOf(s)}</small>
                          {v && <span className="sr-only">, {label(s.id)}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </>
    );
  }

  const globe = !threadOpen && !school && nav.view !== "timeline";
  return (
    <div className="phone">
      <header>
        <MenuButton ref={menuBtn} open={menuOpen} onClick={toggleMenu} />
        <button type="button" className="wm" translate="no" title="Back to the whole field" aria-label="Meander, back to the whole field" onClick={nav.overview}>
          <Mark size={22} />Meander
        </button>
        <TopicButton name={field.words.field} open={menuOpen} onClick={toggleMenu} />
      </header>
      <MenuBar nav={nav} phone />
      <main>
        {globe && <RecallLine nav={nav} phone />}
        {globe && (
          <div className={pickedGroup ? "phone-globe picked" : "phone-globe"} ref={globeBox}>
            <div className="spin-phone">
              {/* critic 4: full width, straight under the tabs */}
              <SpinGlobe key={field.id} field={field} focus={null} states={states} onOpen={openSchool} compact idPrefix="ph" picked={picked} turnTo={turnTo}
                C={[195, 186]} R={180} W={390} H={372} fixed={[]} />
            </div>
            {pickedGroup && (
              <p className="grpline">
                <span>{pickedGroup.name}</span> · {pickedGroup.schools.length} {pickedGroup.schools.length === 1 ? "school" : "schools"} ·{" "}
                <button type="button" onClick={clearGroup}>Clear</button>
              </p>
            )}
          </div>
        )}
        {body}
      </main>
      <SideMenu nav={nav} open={menuOpen} onClose={() => setMenuOpen(false)} returnTo={opener} />
    </div>
  );
}
