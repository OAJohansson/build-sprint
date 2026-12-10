"use client";

// Your thread design directions behind `?thread=t1..t11` (L70–L74). globe-view and phone-view render these instead of
// ThreadSections when the param is set; nothing here changes the globe.
// shortcut: prototype only; delete this folder, src/lib/thread-proto.ts and the hooks in globe-view/phone-view once the
// owner has picked a direction and it is built properly.
import type { Nav } from "../meander";
import { useThread, type ThreadVariant } from "@/lib/thread-proto";
import { EMPTY_LINE, ProtoPicker } from "./parts";
import { PANELS } from "./panels";
import { PhoneLead, Stage } from "./stage";

export { useThreadVariant } from "@/lib/thread-proto";

type Props = { nav: Nav; v: ThreadVariant };

/** Laptop: the panel in the card's place (t5 is a page over the globe instead). */
export function ThreadProtoPanel({ nav, v, cardRef, headingRef }: Props & { cardRef: React.Ref<HTMLElement>; headingRef: React.Ref<HTMLHeadingElement> }) {
  const t = useThread(v);
  const Panel = PANELS[v];
  if (!t.entries.length && v !== "t11") return <EmptyCard nav={nav} cardRef={cardRef} headingRef={headingRef} />;
  if (v === "t7") return <Panel t={t} nav={nav} headingRef={headingRef} />;
  if (v === "t5") {
    return (
      <div className="tp-pagewrap" role="dialog" aria-modal="true" aria-label="Your thread" onClick={(e) => { if (e.target === e.currentTarget) nav.closeThread(); }}>
        <Panel t={t} nav={nav} headingRef={headingRef} />
      </div>
    );
  }
  return (
    <aside className={`card tp-card tp-${v}`} id="thread-panel" aria-label="Your thread" ref={cardRef}>
      <Panel t={t} nav={nav} headingRef={headingRef} />
    </aside>
  );
}

/** The prototype picker, outside the scaled stage so it stays fixed to the window. */
export function ThreadProtoPicker({ v, set }: { v: ThreadVariant; set: (v: ThreadVariant) => void }) {
  return <ProtoPicker v={v} set={set} />;
}

/** Laptop: what a direction draws on the globe's stage. */
export function ThreadProtoStage({ nav, v }: Props) {
  const t = useThread(v);
  return (
    <>
      <Stage key={v} t={t} nav={nav} v={v} />
    </>
  );
}

/** Phone: the thread as its own screen. */
export function ThreadProtoPhone({ nav, v, headingRef }: Props & { headingRef: React.Ref<HTMLHeadingElement> }) {
  const t = useThread(v);
  const Panel = PANELS[v];
  return (
    <section className={`pcard tp-pcard tp-${v}`} style={{ position: "relative" }} aria-label="Your thread">
      {t.entries.length || v === "t11" ? <Panel t={t} nav={nav} headingRef={headingRef} phone /> : <EmptyBody nav={nav} headingRef={headingRef} />}
    </section>
  );
}

/** Phone: t2's line or t3's card above the list. */
export function ThreadProtoPhoneLead({ nav, v }: Props) {
  const t = useThread(v);
  return <PhoneLead t={t} nav={nav} v={v} />;
}

/** Nothing opened yet: the same quiet line in every direction (brief §6, "The thread", empty). */
function EmptyBody({ nav, headingRef }: { nav: Nav; headingRef: React.Ref<HTMLHeadingElement> }) {
  return (
    <>
      <button type="button" className="x" onClick={nav.closeThread}>Close</button>
      <h2 className="sec" tabIndex={-1} ref={headingRef}>Your thread</h2>
      <p className="pending">{EMPTY_LINE}</p>
    </>
  );
}
function EmptyCard({ nav, cardRef, headingRef }: { nav: Nav; cardRef: React.Ref<HTMLElement>; headingRef: React.Ref<HTMLHeadingElement> }) {
  return (
    <aside className="card tp-card" id="thread-panel" aria-label="Your thread" ref={cardRef}>
      <EmptyBody nav={nav} headingRef={headingRef} />
    </aside>
  );
}
