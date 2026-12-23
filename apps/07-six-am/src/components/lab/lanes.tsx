"use client";

// The Lab's map (S1, Listen): ruler (seek; a section click loops it), chord lane, four part lanes,
// hover controls to hear only / mute a part (option B, L177; "Only this" and "Mute" on hover or
// focus, round 6), one dimming rule, and the playhead. Phase 8 slice 1 (H2, H5, H8): under Drums,
// three sub-lanes (Kick, Claps & snares, Hats & shakers) that fill inside the loop once its drums
// are split; outside the loop a faint dotted outline says they aren't split there. The playhead's position comes from the CSS variable --ph on the grid, set
// by the Lab every frame, so the lanes don't re-render as it moves.
import { Fragment, memo, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PartName } from "@/lib/lab/live";
import { DRUM_SUBS, SUB_NAMES, roughReason, unsureText, type DrumSub } from "@/lib/lab/drum-split";
import type { AidsState, DrumSplitState } from "@/lib/lab/transport";
import { AIDS, AIDS_TIP, AID_NAMES, AID_OF, AID_PARTS, AID_PART_LINES, AID_PART_NAMES, AID_TIPS, PARTS_OF, isAidPart, type Aid, type AidPart } from "@/lib/lab/aids";
import { chordCells, type LabPart, type LabSection } from "@/lib/lab/view";
import { BARS_PER_CHORD } from "@/lib/lab/chords";
import { laneBlocks } from "@/lib/lab/activity";
import s from "./lab.module.css";

/** A lane you can hear alone or mute: one of the four parts, one of the drums' finer parts (Phase 8), or a Melody & FX listening aid's part (slice 2). */
export type LaneId = PartName | DrumSub | AidPart;
export const isDrumSub = (id: LaneId): id is DrumSub => (DRUM_SUBS as readonly string[]).includes(id);
/** The part a finer lane belongs to (drums or other), or null for a part itself. */
export const parentOf = (id: LaneId): PartName | null => (isDrumSub(id) ? "drums" : isAidPart(id) ? "other" : null);
/** What you hear (L177): everything, only some lanes (headphones), or everything without some. */
export type Hear = { kind: "all" } | { kind: "only"; parts: LaneId[] } | { kind: "mute"; parts: LaneId[] };
/** Whether a lane is heard: a finer part heard alone keeps its part on; a part alone keeps all its finer parts on. */
export const isHeard = (h: Hear, id: LaneId) => {
  if (h.kind === "all") return true;
  const up = parentOf(id);
  if (h.kind === "only") return h.parts.includes(id) || h.parts.some((x) => parentOf(x) === id) || (up !== null && h.parts.includes(up));
  return !h.parts.includes(id) && !(up !== null && h.parts.includes(up));
};
export const heardParts = (h: Hear, ids: LaneId[]) => ids.map((id) => isHeard(h, id));
/** What you hear by the four parts (for the Mentor): a drum part heard alone counts as Drums; a muted one doesn't mute Drums. */
export const partHear = (h: Hear): { kind: "all" } | { kind: "only" | "mute"; parts: PartName[] } => {
  if (h.kind === "all") return h;
  const parts = [...new Set(h.parts.flatMap((id): PartName[] => { const up = parentOf(id); return up ? (h.kind === "only" ? [up] : []) : [id as PartName]; }))];
  return parts.length ? { kind: h.kind, parts } : { kind: "all" };
};
/** Which aid parts play inside the "other" part's gain (AID_PARTS order): only the chosen aid's, as heard. */
export const heardAidParts = (h: Hear, aid: Aid) => {
  const mine = PARTS_OF[aid];
  const alone = h.kind === "only" && !h.parts.includes("other") && h.parts.some((x) => mine.includes(x as AidPart));
  return AID_PARTS.map((p) => mine.includes(p) && (alone ? h.parts.includes(p) : h.kind === "mute" ? !h.parts.includes(p) : true));
};
/** Which drum parts play (kick, claps, hats) inside the drums part's gain. */
export const heardDrumParts = (h: Hear) => {
  if (h.kind === "only" && !h.parts.includes("drums") && h.parts.some(isDrumSub)) return DRUM_SUBS.map((x) => h.parts.includes(x));
  if (h.kind === "mute") return DRUM_SUBS.map((x) => !h.parts.includes(x));
  return [true, true, true];
};

const Phones = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M2.5 10V8a5.5 5.5 0 0 1 11 0v2" fill="none" stroke="currentColor" strokeWidth="1.4" /><rect x="1.8" y="9.3" width="3" height="4.6" rx="1" fill="currentColor" /><rect x="11.2" y="9.3" width="3" height="4.6" rx="1" fill="currentColor" /></svg>
);

const MuteIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M2 6h2.6L8 3.2v9.6L4.6 10H2z" fill="currentColor" /><path d="M10.5 6l4 4m0-4l-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
);

/** The chip by Play while you're not hearing everything: "Only Bass ×" / "Bass muted ×". */
export function HearChip({ hear, parts, rough, onClear }: { hear: Hear; parts: LabPart[]; rough?: boolean; onClear: () => void }) {
  if (hear.kind === "all") return null;
  const names = hear.parts.map((id) => (isDrumSub(id) ? SUB_NAMES[rough ? "bands" : "model"][id] : isAidPart(id) ? AID_PART_NAMES[id] : parts.find((p) => p.id === id)?.name ?? id)).join(", ");
  const text = hear.kind === "only" ? `Only ${names}` : `${names} muted`;
  return (
    <span className={s.hearChip} title={text}>
      {/* Fidelity round: the chip sits in a fixed slot; a long list ellipsises (its full text in the title and the ×'s label). */}
      <span className={s.hearText}>{text}</span>
      <button className={s.x} onClick={onClear} aria-label={`${text}: hear everything again`}>×</button>
    </span>
  );
}

/** The name column (round 6: room for a drum part's name beside Mute and "Only this"). */
const LABEL = 280;
const PART_ORDER: PartName[] = ["drums", "bass", "other", "vocals"];
/** Round 6 copy (draft): each lane name's tip, what the lane holds in plain words. */
const LANE_TIPS: Record<PartName | DrumSub, string> = {
  drums: "The whole kit. Drums are split only inside the loop. Move the loop to split another part.",
  kick: "The low thump on the beat.", claps: "The hits on 2 and 4.", hats: "Hi-hats, shakers and rides: all the high sounds together.",
  bass: "The low line.", other: "Chords, leads, pads and effects.", vocals: "Singing and chops.",
};
const BAND_TIPS: Record<DrumSub, string> = {
  kick: "Mostly the kick. Rough: split by pitch, not by drum.",
  claps: "Mostly claps and snares. Rough: split by pitch, not by drum.",
  hats: "Mostly hats and shakers. Rough: split by pitch, not by drum.",
};

/**
 * Round 6's tooltip: hover (after 500 ms, then at once) or keyboard focus. `lane` opens it over the
 * lane to the right of the row's name, never over the next row's name (T266); `below` under it.
 */
export function Tip({ text, children, place = "lane", underline = false, inButton = false, className, now = false }: { text: string; children: ReactNode; place?: "lane" | "below" | "above" | "belowEnd"; underline?: boolean; inButton?: boolean; className?: string; now?: boolean }) {
  const id = useId();
  const tip = useRef<HTMLSpanElement>(null);
  // U12-2: before it shows, the tip is nudged back inside the window (8 px margin) if it would run off an edge.
  const fit = () => {
    const el = tip.current;
    if (!el) return;
    el.style.translate = "0px 0px";
    const r = el.getBoundingClientRect(), pad = 8, vw = document.documentElement.clientWidth;
    const dx = r.right > vw - pad ? vw - pad - r.right : r.left < pad ? pad - r.left : 0;
    el.style.translate = `${Math.floor(dx)}px 0px`;
  };
  return (
    <span className={`${s.tipWrap} ${className ?? ""}`} data-place={place} data-line={underline ? "" : undefined} data-now={now ? "" : undefined} tabIndex={underline && !inButton ? 0 : undefined} aria-describedby={inButton ? undefined : id}
      onMouseEnter={fit} onFocus={fit}>
      {children}
      <span role="tooltip" id={id} className={s.tip} ref={tip}>{text}</span>
    </span>
  );
}

/**
 * Mute and "Only this" (round 6; U8-5, U8-8): icons only, in a fixed width, so a name is never cut
 * when they show; the words are in each one's tip. At rest a faint headphone (≥ 3:1) and Mute hidden
 * but in the Tab order; on hover or focus of the row both show; a lit one stays.
 */
function HearControls({ name, only, muted, disabled, onlyOff = disabled, onlyTip, onOnly, onMute }: { name: string; only: boolean; muted: boolean; disabled?: boolean; /** "Only this" may work before Mute does: it loops the section first (OR8-5). */ onlyOff?: boolean; onlyTip?: string; onOnly: (add: boolean) => void; onMute: () => void }) {
  return (
    <span className={s.ctl} data-lit={only || muted ? "" : undefined}>
      <button type="button" className={s.muteBtn} data-lit={muted ? "" : undefined} aria-pressed={muted} disabled={disabled} onClick={onMute} aria-label={`Mute ${name}`}>
        <Tip text={muted ? "Muted: click to hear it again" : "Mute"} inButton><MuteIcon /></Tip>
      </button>
      <button type="button" className={s.onlyBtn} data-lit={only ? "" : undefined} aria-pressed={only} disabled={onlyOff} onClick={(e) => onOnly(e.shiftKey)} aria-label={`Hear only ${name}`}>
        <Tip text={onlyTip ? onlyTip : only ? "Only this: click to hear everything again" : "Only this (⇧-click adds it to the parts already alone)"} inButton><Phones /></Tip>
      </button>
    </span>
  );
}
const CODES: Record<string, string> = { breakdown: "Brk", build: "Bld", outro: "Out", intro: "Intro", drop: "Drop", groove: "Grv", break: "Brk", section: "Sec", part: "Pt", verse: "Vs", chorus: "Ch" };
/** Fidelity round (U10-4): a section's short forms, longest first: "Part A" → "Pt A" → "Pt" → "P". */
function shortNames(label: string): string[] {
  const [w0, ...rest] = label.split(" ");
  const code = CODES[w0.toLowerCase()] ?? w0.slice(0, 3);
  return [[code, ...rest].join(" "), code, w0.charAt(0)];
}

type LanesProps = {
  bars: number;
  sections: LabSection[];
  parts: LabPart[];
  chords: (string | null)[];
  /** The separated parts' levels per bar as heard (drums, bass, other, vocals), or null. */
  levels: (number | null)[][] | null;
  hear: Hear;
  focus: PartName;
  onOnly: (id: PartName, add?: boolean) => void;
  onMute: (id: PartName) => void;
  /** Seek to a 1-based bar; ←/→ on the ruler move 4 bars from `bar`. */
  onSeek: (bar: number) => void;
  bar: number;
  /** The looped bars (1-based, `to` exclusive), or null. */
  loop: { from: number; to: number } | null;
  onLoop: (x: LabSection) => void;
  catching: boolean;
  dimmed: boolean;
  /** Drawn inside the focus lane: the Mentor's dots, "+ Ask" and the open card (S2). */
  overlay?: ReactNode;
  /** Phase 8: the loop's drum split (null without a loop in memory), and whether the loop is filling. */
  drums: DrumSplitState | null;
  loopFilling: boolean;
  onOnlySub: (id: DrumSub | AidPart, add?: boolean) => void;
  onMuteSub: (id: DrumSub | AidPart) => void;
  /** Slice 2 (H3): the loop's listening aids (null without a loop in memory), the chosen aid and its switch. */
  aids: AidsState | null;
  aid: Aid;
  onAid: (a: Aid) => void;
  /** Phase 8 slice 3 (H6): a song you own is split everywhere: each drum part's level per bar (kick,
   *  claps, hats). Its sections play from their start on a click and loop with their own small "Loop". */
  owned?: { subLevels: (number | null)[][] } | null;
};

export const Lanes = memo(function Lanes(p: LanesProps) {
  const { bars } = p;
  const ruler = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(1240);
  useEffect(() => {
    const el = ruler.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setPx(e.contentRect.width || 1240));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pct = (bar: number) => `${((bar - 1) / bars) * 100}%`;
  const w = (from: number, to: number) => `${((to - from) / bars) * 100}%`;
  const seekAt = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    p.onSeek(Math.max(1, Math.min(bars, Math.floor(1 + ((e.clientX - r.left) / r.width) * bars))));
  };
  const cells = chordCells(p.chords, bars);
  // Chord names need ~24 px per 8-bar cell; narrower, only the chord at each section start is written.
  const narrow = (px * 8) / bars < 24;
  const progressions = narrow ? p.sections.map((x) => ({ ...x, text: cells.find((c) => c.from >= x.from && c.from < x.to)?.name ?? "" })).filter((x) => x.text) : [];
  // T110: bar numbers at the section starts they label, left-aligned under the name (one where it fits).
  const ticks = p.sections.filter((x) => ((x.to - x.from) / bars) * px >= 28).map((x) => x.from);
  // A section name that doesn't fit becomes a short code, never an ellipsis (full name in its label).
  const fits = (t: string, x: LabSection) => t.length * 7.2 + 16 <= ((x.to - x.from) / bars) * px;
  const label = (x: LabSection) => [x.label, ...shortNames(x.label)].find((t) => fits(t, x)) ?? "";
  // U10-4: a section whose name is cut (a short code, or the owned song's "Loop" over it) shows its
  // full name under the pointer or focus, on the ruler's lower line.
  const cut = (x: LabSection) => label(x) !== x.label || (!!p.owned && x.label.length * 7.2 + 16 + 46 > ((x.to - x.from) / bars) * px);
  const [peek, setPeek] = useState<LabSection | null>(null);
  const peekOn = (x: LabSection) => ({
    onMouseEnter: () => setPeek(cut(x) ? x : null), onMouseLeave: () => setPeek(null),
    onFocus: () => setPeek(cut(x) ? x : null), onBlur: () => setPeek(null),
  });
  // Every 8-bar cell (LS1-5): not heard yet (faint dash), heard without a clear chord (–), or a name.
  // Fidelity round (T285): neighbouring cells with the same chord are one cell ("Em" over 16 bars, not two).
  const allCells = p.chords.map((name, i) => ({ from: 1 + i * BARS_PER_CHORD, to: Math.min(1 + (i + 1) * BARS_PER_CHORD, bars + 1), name })).filter((c) => c.from <= bars)
    .reduce<{ from: number; to: number; name: string | null }[]>((out, c) => {
      const last = out.at(-1);
      if (last && c.name !== null && c.name !== "" && last.name === c.name && last.to === c.from) last.to = c.to;
      else out.push({ ...c });
      return out;
    }, []);
  const anyHeard = p.chords.some((c) => c !== null);
  const loopedSection = p.loop ? p.sections.find((x) => p.loop!.from >= x.from && p.loop!.from < x.to) : null;
  const on = heardParts(p.hear, p.parts.map((x) => x.id));
  const head = <i className={s.playhead} data-catching={p.catching ? "" : undefined} style={{ left: "var(--ph, 0%)" }} />;
  return (
    <div className={s.grid} data-lab-grid data-disabled={p.dimmed ? "" : undefined} style={{ gridTemplateColumns: `${LABEL}px minmax(0,1fr)`, gridTemplateRows: `46px 26px ${p.parts.map((x) => (x.id === "drums" ? "minmax(56px, 1fr) repeat(3, 44px)" : x.id === "other" ? `minmax(56px, 1fr) 40px repeat(${PARTS_OF[p.aid].length}, 46px)${" var(--padRow, 0px)".repeat(AID_ROWS - PARTS_OF[p.aid].length)}` : "minmax(56px, 1fr)")).join(" ")}` } as CSSProperties}>
      <div className={s.corner} />
      <div ref={ruler} className={s.ruler} onClick={seekAt} role="slider" tabIndex={0} aria-label="Playhead, bar" aria-valuemin={1} aria-valuemax={bars} aria-valuenow={Math.floor(p.bar)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); p.onSeek(Math.min(bars, Math.floor(p.bar) + 4)); }
          if (e.key === "ArrowLeft") { e.preventDefault(); p.onSeek(Math.max(1, Math.floor(p.bar) - 4)); }
        }}>
        {p.loop && <i className={s.loopBand} style={{ left: pct(p.loop.from), width: w(p.loop.from, p.loop.to) }} />}
        {p.sections.map((x) => (
          p.owned ? (
            <Fragment key={x.from}>
              <button className={s.sec} data-own="" data-looped={loopedSection === x ? "" : undefined} style={{ left: pct(x.from), width: w(x.from, x.to) }} title={`Play from ${x.label}, bar ${x.from}`}
                onClick={(e) => { e.stopPropagation(); p.onSeek(x.from); }} aria-label={`Play from ${x.label}, bar ${x.from}`} {...peekOn(x)}>
                {label(x)}
              </button>
              {/* T266: "Loop" is its own small button, apart from the name; it shows on hover or focus, and stays while looped. */}
              <button className={s.secLoop} style={{ left: `calc(${pct(x.to)} - 46px)` }} onClick={(e) => { e.stopPropagation(); p.onLoop(x); }}
                aria-pressed={loopedSection === x} aria-label={`Loop ${x.label}, bars ${x.from} to ${x.to - 1}`} title={`Loop ${x.label}, bars ${x.from}–${x.to - 1}`} {...peekOn(x)}>Loop</button>
            </Fragment>
          ) : (
          <button key={x.from} className={s.sec} style={{ left: pct(x.from), width: w(x.from, x.to) }} title={`Loop ${x.label}, bars ${x.from}–${x.to - 1}`}
            onClick={(e) => { e.stopPropagation(); p.onLoop(x); }} aria-pressed={loopedSection === x} aria-label={`Loop ${x.label}, bars ${x.from} to ${x.to - 1}`} {...peekOn(x)}>
            {label(x)}
          </button>
          )
        ))}
        {ticks.map((b) => <span key={b} className={s.num} style={{ left: pct(b) }}>{b}</span>)}
        {peek && <span className={s.secPeek} aria-hidden style={(peek.from - 1) / bars > 0.7 ? { right: `${(1 - (peek.to - 1) / bars) * 100}%` } : { left: pct(peek.from) }}>{peek.label} · bars {peek.from}–{peek.to - 1}</span>}
        <i className={`${s.playhead} ${s.playheadTop}`} data-catching={p.catching ? "" : undefined} style={{ left: "var(--ph, 0%)" }} />
      </div>
      <div className={s.lhChord}>Chords <small>est.</small></div>
      <div className={s.chordLane} onClick={seekAt}>
        {!anyHeard && <span className={s.chordNote}>Chords fill in as you listen</span>}
        {anyHeard && allCells.map((c) => (
          <span key={c.from} className={s.chord} data-unheard={c.name === null ? "" : undefined}
            title={c.name === null ? `Not heard yet, bars ${c.from}–${c.to - 1}` : c.name ? `${c.name} (estimate), bars ${c.from}–${c.to - 1}` : `No clear chord, bars ${c.from}–${c.to - 1}`}
            style={{ left: pct(c.from), width: w(c.from, c.to) }}>{narrow ? "" : c.name === null ? "-" : c.name || "–"}</span>
        ))}
        {progressions.map((x) => <span key={x.from} className={s.prog} style={{ left: pct(x.from), width: w(x.from, x.to) }}>{x.text}</span>)}
        {head}
      </div>
      {p.parts.map((x, i) => (
        <Fragment key={x.id}>
          <Lane x={x} levels={p.levels?.[PART_ORDER.indexOf(x.id)] ?? null} on={on[i]} focus={p.focus === x.id} hear={p.hear} onOnly={p.onOnly} onMute={p.onMute} loop={p.loop} pct={pct} w={w} seekAt={seekAt} head={head}
            status={x.id === "drums" ? <DrumsStatus d={p.drums} filling={p.loopFilling} /> : x.id === "other" ? <AidsStatus a={p.aids} filling={p.loopFilling} /> : null}
            overlay={p.focus === x.id ? p.overlay : null} />
          {x.id === "drums" && DRUM_SUBS.map((id) => (
            <SubLane key={id} id={id} drums={x} d={p.drums} filling={p.loopFilling} hear={p.hear} loop={p.loop} pct={pct} w={w} seekAt={seekAt} head={head} onOnly={p.onOnlySub} onMute={p.onMuteSub}
              whole={p.owned ? p.owned.subLevels[DRUM_SUBS.indexOf(id)] ?? [] : null} />
          ))}
          {x.id === "other" && <AidSwitch aid={p.aid} onAid={p.onAid} head={head} />}
          {x.id === "other" && PARTS_OF[p.aid].map((id) => (
            <AidLane key={id} id={id} other={x} a={p.aids} filling={p.loopFilling} hear={p.hear} loop={p.loop} pct={pct} w={w} seekAt={seekAt} head={head} onOnly={p.onOnlySub} onMute={p.onMuteSub} />
          ))}
          {/* T266: the aids always take three rows, so switching between two- and three-part aids moves nothing below. */}
          {x.id === "other" && Array.from({ length: AID_ROWS - PARTS_OF[p.aid].length }, (_, i) => (
            <Fragment key={`pad${i}`}><div className={s.lh} data-sub="" data-pad="" aria-hidden /><div className={s.lane} data-sub="" data-pad="" aria-hidden>{head}</div></Fragment>
          ))}
        </Fragment>
      ))}
    </div>
  );
});

function Lane({ x, levels, on, focus, hear, onOnly, onMute, loop, pct, w, seekAt, head, overlay, status }: {
  x: LabPart; levels: (number | null)[] | null; on: boolean; focus: boolean; hear: Hear; onOnly: (id: PartName, add?: boolean) => void; onMute: (id: PartName) => void;
  loop: { from: number; to: number } | null; pct: (b: number) => string; w: (a: number, b: number) => string;
  seekAt: (e: React.MouseEvent<HTMLElement>) => void; head: React.ReactNode; overlay: ReactNode; status: ReactNode;
}) {
  const state = on ? "on" : "dim";
  const f = focus ? "" : undefined;
  const only = hear.kind === "only" && hear.parts.includes(x.id);
  const muted = hear.kind === "mute" && hear.parts.includes(x.id);
  // LS1-N1: bars heard come from the separated part itself; the rest keep the map's estimate, faint.
  // Round 6: one row per lane (the drums' finer parts have their own lanes now).
  const r = laneBlocks(levels ?? [], x.blocks);
  return (
    <>
      <div className={s.lh} data-lh="" data-st={state} data-focus={f} style={{ "--c": x.color } as CSSProperties}>
        <div className={s.lhTop}>
          <Tip text={LANE_TIPS[x.id]}><span className={s.lhName}>{x.name}</span></Tip>
          <HearControls name={x.name} only={only} muted={muted} onOnly={(add) => onOnly(x.id, add)} onMute={() => onMute(x.id)} />
        </div>
        {status}
      </div>
      <div className={s.lane} data-st={state} data-focus={f} data-part={x.id} onClick={seekAt}>
        {loop && <i className={s.loopShade} style={{ left: pct(loop.from), width: w(loop.from, loop.to) }} />}
        <div className={s.subs}>
          <div className={s.subRow}>
            {r.estimate.map((b) => (
              <span key={b.from} className={s.subBlock} data-est="" data-maybe={b.level === "maybe" ? "" : undefined}
                title={`${x.name}, bars ${b.from}–${b.to - 1} (${b.level === "maybe" ? "maybe, " : ""}estimated; not heard yet)`}
                style={{ left: pct(b.from), width: w(b.from, b.to), "--c": x.color } as CSSProperties} />
            ))}
          </div>
          {r.heard.length > 0 && (
            <div className={s.heardRow}>
              {r.heard.map((b) => (
                <span key={b.from} className={s.subBlock} data-maybe={b.level === "maybe" ? "" : undefined}
                  title={`${x.name}, bars ${b.from}–${b.to - 1} (${b.level === "maybe" ? "quiet, " : ""}heard)`}
                  style={{ left: pct(b.from), width: w(b.from, b.to), "--c": x.color } as CSSProperties} />
              ))}
            </div>
          )}
        </div>
        <OutShade loop={loop} pct={pct} w={w} />
        {head}
        {overlay}
      </div>
    </>
  );
}

/** OR8-5: hearing a finer part alone needs a loop, so the button makes one. */
const LOOPS_FIRST = "Only this: loops this section first, then splits it so you can hear this alone";
const WAITS = "Ready in a moment: the loop is being split";

/** Drums' live status under its name: the split's progress in plain words, or the honest "rough split" (H8). */
function DrumsStatus({ d, filling }: { d: DrumSplitState | null; filling: boolean }) {
  if (!d) return filling ? <span className={s.lhStatus}>splits once looped</span> : null;
  if (d.method === "bands") {
    return <Tip text={roughReason(d.why)} underline><span className={s.lhStatus} data-why={d.why ?? undefined}>rough split</span></Tip>;
  }
  if (d.state === "model") {
    const dl = d.download && d.download.total ? Math.floor((d.download.loaded / d.download.total) * 100) : null;
    return <Tip text="The drum splitter downloads once, then it’s kept in this browser. The loop keeps playing."><span className={s.lhStatus}>{dl !== null ? `getting the drum splitter, ${dl}%` : "getting ready to split"}</span></Tip>;
  }
  if (d.state === "splitting") {
    return <Tip text="The loop keeps playing while the drums split."><span className={s.lhStatus}>{d.etaS !== null ? `splitting, ${d.etaS} s left` : "splitting…"}</span></Tip>;
  }
  if (d.state === "error") return <Tip text={d.error ?? "The split failed."} underline><span className={s.lhStatus}>couldn’t split</span></Tip>;
  return null;
}

/**
 * One of the drums' finer parts (H2): inside the loop its block fills as the split runs, then plays
 * alone or mutes; an unsure part is dashed and says "unsure" (H5); bands are striped (H8). Outside
 * the loop, a faint dotted outline where the drums play: not split there.
 */
function AidsStatus({ a, filling }: { a: AidsState | null; filling: boolean }) {
  if (!a) return filling ? <span className={s.lhStatus}>sorts once looped</span> : null;
  if (a.state === "splitting") return <span className={s.lhStatus}>sorting the sounds, {Math.round(a.progress * 100)}%</span>;
  if (a.state === "error") return <Tip text={a.error ?? "The listening aids failed."} underline><span className={s.lhStatus}>couldn’t sort</span></Tip>;
  return null;
}

/** The most parts any aid has (Low / Mid / High). */
const AID_ROWS = 3;

/** H3: "Listening aids" and the one switch that picks the aid (design round 6, 1.4 / 1.5). */
function AidSwitch({ aid, onAid, head }: { aid: Aid; onAid: (a: Aid) => void; head: ReactNode }) {
  return (
    <>
      <div className={s.lh} data-lh="" data-sub="" data-aids="">
        <Tip text={AIDS_TIP} underline><span className={s.lhName}>Listening aids</span></Tip>
      </div>
      <div className={s.lane} data-sub="" data-aids="">
        <div className={s.aidSwitch} role="radiogroup" aria-label="Listening aids">
          {AIDS.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={aid === x} onClick={() => onAid(x)}>{AID_NAMES[x]}</button>
          ))}
        </div>
        {head}
      </div>
    </>
  );
}

/**
 * One part of the chosen listening aid (H3): inside the loop its block fills as the aids are made,
 * then plays alone or mutes; outside the loop a faint dotted outline (not sorted there).
 */
/**
 * Fidelity round (U12-6, critic (a)): the loop is lit. Every lane's blocks outside the loop sit under
 * the dim fill of a lane that isn't heard; inside the loop they keep full colour; with no loop set the
 * whole lane sits under a lighter veil (a middle value).
 */
function OutShade({ loop, pct }: { loop: { from: number; to: number } | null; pct: (b: number) => string; w?: unknown }) {
  if (!loop) return <i className={s.outShade} data-mid="" style={{ left: 0, right: 0 }} aria-hidden />;
  return (
    <>
      <i className={s.outShade} style={{ left: 0, width: pct(loop.from) }} aria-hidden />
      <i className={s.outShade} style={{ left: pct(loop.to), right: 0 }} aria-hidden />
    </>
  );
}

/**
 * Fidelity round (U11-2): where a part plays outside the loop it isn't split or sorted there: one
 * faint outline before the loop and one after it (from the part's first to its last bar), not a box
 * per block.
 */
function outsideLoop(blocks: { from: number; to: number }[], loop: { from: number; to: number } | null): { from: number; to: number }[] {
  if (!blocks.length) return [];
  const a = Math.min(...blocks.map((b) => b.from)), z = Math.max(...blocks.map((b) => b.to));
  if (!loop) return [{ from: a, to: z }];
  return [...(a < loop.from ? [{ from: a, to: Math.min(z, loop.from) }] : []), ...(z > loop.to ? [{ from: Math.max(a, loop.to), to: z }] : [])];
}

function AidLane({ id, other, a, filling, hear, loop, pct, w, seekAt, head, onOnly, onMute }: {
  id: AidPart; other: LabPart; a: AidsState | null; filling: boolean; hear: Hear; loop: { from: number; to: number } | null;
  pct: (b: number) => string; w: (a: number, b: number) => string; seekAt: (e: React.MouseEvent<HTMLElement>) => void; head: ReactNode;
  onOnly: (id: AidPart, add?: boolean) => void; onMute: (id: AidPart) => void;
}) {
  const name = AID_PART_NAMES[id];
  const ready = a?.state === "ready";
  const on = isHeard(hear, id);
  const only = hear.kind === "only" && hear.parts.includes(id);
  const muted = hear.kind === "mute" && hear.parts.includes(id);
  const silent = ready && (a.levelsDb?.[id] ?? 0) < -45;
  const outside = outsideLoop(other.blocks, loop);
  const progress = ready ? 1 : a?.state === "splitting" ? a.progress : 0;
  return (
    <>
      <div className={s.lh} data-lh="" data-sub="" data-aid={AID_OF[id]} data-st={on ? "on" : "dim"} style={{ "--c": other.color } as CSSProperties}>
        <div className={s.lhTop}>
          <Tip text={AID_TIPS[id]}><span className={s.lhName}>{name}</span></Tip>
          <HearControls name={name} only={only} muted={muted} disabled={!ready} onlyOff={!ready && !!loop} onlyTip={ready ? undefined : loop ? WAITS : LOOPS_FIRST} onOnly={(add) => onOnly(id, add)} onMute={() => onMute(id)} />
        </div>
        {/* U9-1: the same second line as the Make menu. */}
        <span className={s.lhLine}>{AID_PART_LINES[id]}</span>
      </div>
      <div className={s.lane} data-sub="" data-st={on ? "on" : "dim"} onClick={seekAt}>
        {loop && <i className={s.loopShade} style={{ left: pct(loop.from), width: w(loop.from, loop.to) }} />}
        <div className={s.subs}>
          <div className={s.subRow}>
            {outside.map((b) => (
              <span key={b.from} className={s.unsplit} title="Not sorted here yet. Move the loop." style={{ left: pct(b.from), width: w(b.from, b.to) }} />
            ))}
            {loop && !a && (
              <span className={s.unsplit} title={filling ? "Sorted once the loop is in memory." : "Not sorted here yet. Move the loop."} style={{ left: pct(loop.from), width: w(loop.from, loop.to) }} />
            )}
            {loop && a && (
              <span className={s.splitBlock} data-silent={silent ? "" : undefined} data-ready={ready ? "" : undefined}
                title={ready ? (silent ? `${name}: next to nothing here` : `${name}, bars ${loop.from}–${loop.to - 1} (a listening aid)`) : "Sorting: the loop keeps playing"}
                style={{ left: pct(loop.from), width: w(loop.from, loop.to), "--c": other.color, "--fill": `${Math.round(progress * 100)}%` } as CSSProperties} />
            )}
          </div>
        </div>
        <OutShade loop={loop} pct={pct} w={w} />
        {head}
      </div>
    </>
  );
}

function SubLane({ id, drums, d, filling, hear, loop, pct, w, seekAt, head, onOnly, onMute, whole }: {
  id: DrumSub; drums: LabPart; d: DrumSplitState | null; filling: boolean; hear: Hear; loop: { from: number; to: number } | null;
  pct: (b: number) => string; w: (a: number, b: number) => string; seekAt: (e: React.MouseEvent<HTMLElement>) => void; head: ReactNode;
  onOnly: (id: DrumSub, add?: boolean) => void; onMute: (id: DrumSub) => void;
  /** A song you own: this drum part's level per bar over the whole song (it's split everywhere). */
  whole?: (number | null)[] | null;
}) {
  const rough = d?.method === "bands";
  const name = SUB_NAMES[rough ? "bands" : "model"][id];
  const ready = d?.state === "ready";
  const on = isHeard(hear, id);
  const only = hear.kind === "only" && hear.parts.includes(id);
  const muted = hear.kind === "mute" && hear.parts.includes(id);
  const unsure = ready && !rough ? d.unsure?.[id] ?? null : null;
  const silent = ready && (d.levelsDb?.[id] ?? 0) < -45;
  // Where the drums play outside the loop (by the map's estimate): not split there.
  const outside = outsideLoop(drums.blocks, loop);
  const progress = ready ? 1 : d?.state === "splitting" ? d.progress : 0;
  return (
    <>
      <div className={s.lh} data-lh="" data-sub="" data-st={on ? "on" : "dim"} style={{ "--c": drums.color } as CSSProperties}>
        <div className={s.lhTop}>
          <Tip text={rough ? BAND_TIPS[id] : LANE_TIPS[id]}><span className={s.lhName}>{name}</span></Tip>
          <HearControls name={name} only={only} muted={muted} disabled={!ready} onlyOff={!ready && !!loop} onlyTip={ready ? undefined : loop ? WAITS : LOOPS_FIRST} onOnly={(add) => onOnly(id, add)} onMute={() => onMute(id)} />
        </div>
        {unsure && <Tip text={unsureText(id, unsure)} underline><span className={s.lhStatus}>unsure</span></Tip>}
      </div>
      <div className={s.lane} data-sub="" data-st={on ? "on" : "dim"} onClick={seekAt}>
        {loop && <i className={s.loopShade} style={{ left: pct(loop.from), width: w(loop.from, loop.to) }} />}
        <div className={s.subs}>
          {whole ? (
            <div className={s.subRow}>
              {laneBlocks(whole, []).heard.map((b) => (
                <span key={b.from} className={s.subBlock} data-maybe={b.level === "maybe" ? "" : undefined}
                  title={`${name}, bars ${b.from}–${b.to - 1}${b.level === "maybe" ? " (quiet)" : ""}`}
                  style={{ left: pct(b.from), width: w(b.from, b.to), "--c": drums.color } as CSSProperties} />
              ))}
            </div>
          ) : (
          <div className={s.subRow}>
            {outside.map((b) => (
              <span key={b.from} className={s.unsplit} title="Not split here yet. Move the loop." style={{ left: pct(b.from), width: w(b.from, b.to) }} />
            ))}
            {loop && !d && (
              <span className={s.unsplit} title={filling ? "Splits once the loop is in memory." : "Not split here yet. Move the loop."} style={{ left: pct(loop.from), width: w(loop.from, loop.to) }} />
            )}
            {loop && d && (
              <span className={s.splitBlock} data-rough={rough ? "" : undefined} data-unsure={unsure ? "" : undefined} data-silent={silent ? "" : undefined} data-ready={ready ? "" : undefined}
                title={ready ? (unsure ? `${name}: ${unsureText(id, unsure)}` : silent ? `${name}: next to nothing here` : `${name}, bars ${loop.from}–${loop.to - 1}`) : "Splitting: the loop keeps playing"}
                style={{ left: pct(loop.from), width: w(loop.from, loop.to), "--c": drums.color, "--fill": `${Math.round(progress * 100)}%` } as CSSProperties} />
            )}
          </div>
          )}
        </div>
        <OutShade loop={loop} pct={pct} w={w} />
        {head}
      </div>
    </>
  );
}
