"use client";

// The globe you spin (L62–L67, direction A4): the front half shows, faint dots stand in for the back, and a group
// picked in the list lights its schools and shows its name over them (L68). Drag spins it (with inertia), arrow keys turn it, and opening a school turns it to
// the front and pulls its neighbours into a ring round it (L65). Laptop and phone overview; the phone is `compact`.
// Keyboard: the globe takes focus and turns with the arrow keys; Tab runs through the front schools from the centre
// out (an open school's ring first, clockwise from the top), so the order follows what you see, not the content.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { splitName, type Field } from "@/lib/content";
import { vec, type Vec3 } from "@/lib/globe";
import { arcPath, arcPoints, centroid, clampPitch, facingRot, graticule, lerpRot, ortho, layoutRing, placeSpinLabels, ringThread, rotate, type Box, type RingSpot, type Rot } from "@/lib/spin";
import { stateLabel, type SchoolState } from "@/lib/progress";
import { timelineRows } from "@/lib/timeline";

/** The groups the list and the region names show: genre groups for music, the timeline's eras for philosophy (L66). */
export function groupsOf(field: Field) {
  if (field.families.length) return field.families.map((f) => ({ id: f.id, name: f.name, schools: field.schools.filter((s) => s.family === f.id) }));
  const rows = timelineRows(field.schools, undefined, field.spans, field.eras);
  return field.eras.map((e, i) => ({ id: `era-${i}`, name: e.name, schools: rows.filter((r) => r.era === i).map((r) => r.item) }));
}
/** The densest side of the sphere: the point with the most others within about 63°, then the middle of that crowd. */
function densest(vs: Vec3[]): Vec3 {
  const d = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let best = vs[0], n = -1;
  for (const v of vs) { const k = vs.filter((w) => d(v, w) > 0.45).length; if (k > n) { n = k; best = v; } }
  return centroid(vs.filter((w) => d(best, w) > 0.45));
}

type Props = {
  field: Field;
  focus: string | null;
  states: Map<string, SchoolState>;
  onOpen: (id: string) => void;
  /** A school under the pointer or keyboard focus (or none): the laptop shows an open school's neighbour's reason. */
  onHover?: (id: string | null) => void;
  /** Centre and radius with a school open. */
  C: [number, number];
  R: number;
  /** Centre and radius on the overview, when they differ (laptop: centred in the room right of the list). */
  overview?: { C: [number, number]; R: number };
  W: number;
  H: number;
  /** Places labels must stay clear of (header, card, the list). */
  fixed: Box[];
  /** Phone: smaller type, fewer names, no pull-in and no rim names. */
  compact?: boolean;
  /** Hides the globe's buttons from the keyboard (inside a school, on the timeline). */
  inert?: boolean;
  /** The group picked in the list (clicked, or its row hovered or focused; L68): its schools light and its name shows. */
  picked?: string | null;
  /** Asks the globe to turn to this point (the list's group). */
  turnTo?: { v: Vec3; n: number } | null;
  idPrefix: string;
  children?: ReactNode;
};

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const TAU = 2 * Math.PI;
// The server and the browser must print the same numbers, so everything drawn is rounded to 0.1 px.
const r1 = (v: number) => Math.round(v * 10) / 10;

export function SpinGlobe({ field, focus, states, onOpen, onHover, C: C0, R: R0, overview, W, H, fixed, compact, inert, picked, turnTo, idPrefix, children }: Props) {
  const R = !focus && overview ? overview.R : R0;
  const C: [number, number] = !focus && overview ? overview.C : C0;
  const V = useMemo(() => Object.fromEntries(field.schools.map((s) => [s.id, vec(field.positions[s.id])])) as Record<string, Vec3>, [field]);
  const start = useMemo(() => {
    const r = facingRot(focus ? V[focus] : densest(Object.values(V)));
    return { yaw: r.yaw, pitch: clampPitch(r.pitch - 0.12) };
  }, [field]); // eslint-disable-line react-hooks/exhaustive-deps -- where it starts, per field
  const [rot, setRot] = useState<Rot>(start);
  const rotRef = useRef(rot);
  const set = (r: Rot) => { rotRef.current = r; setRot(r); };
  // Where the globe last came to rest: the Tab order follows it, so it doesn't reshuffle while the globe turns.
  const [rest, setRest] = useState<Rot>(start);
  const settle = () => setRest(rotRef.current);

  const raf = useRef(0);
  const stop = () => cancelAnimationFrame(raf.current);
  // Reduced motion: every turn lands at once, no glide.
  const turn = (to: Rot, ms = 700) => {
    stop();
    // (next frame, not now: a turn asked for from an effect must not set state inside it)
    if (reduced()) { raf.current = requestAnimationFrame(() => { set(to); settle(); }); return; }
    const from = rotRef.current, t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      set(lerpRot(from, to, ease(k)));
      if (k < 1) raf.current = requestAnimationFrame(step);
      else settle();
    };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => { if (focus && V[focus]) turn(facingRot(V[focus])); }, [focus, V]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (turnTo) { const r = facingRot(turnTo.v); turn({ yaw: r.yaw, pitch: clampPitch(r.pitch - 0.1) }); } }, [turnTo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stop, []);

  // Pull-in (L65, laptop): opening a school pulls its neighbours off the sphere into a ring round it, so every name
  // fits; closing it lets them go back. `pull` runs 0 → 1 while the globe turns; with reduced motion it jumps to 1.
  const pullOn = !!focus && !compact;
  const [pull, setPull] = useState(1);
  const pullRaf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(pullRaf.current);
    if (!pullOn) return;
    const t0 = performance.now(), ms = reduced() ? 0 : 800;
    const step = (t: number) => {
      const k = ms ? Math.min(1, (t - t0) / ms) : 1;
      setPull(k);
      if (k < 1) pullRaf.current = requestAnimationFrame(step);
    };
    pullRaf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(pullRaf.current);
  }, [focus, pullOn]);

  // Drag to spin. Window listeners, not pointer capture, so a click on a name still lands on its button.
  // `touch-action: none` on the globe (CSS) keeps a drag on the phone from scrolling the page.
  const wrap = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !wrap.current) return;
    stop();
    const k = wrap.current.getBoundingClientRect().width / W || 1;
    const sx = e.clientX, sy = e.clientY, r0 = rotRef.current;
    dragged.current = false;
    let last = { x: sx, y: sy, t: performance.now() }, vx = 0, vy = 0;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
      if (!dragged.current && Math.hypot(dx, dy) < 4) return;
      dragged.current = true;
      const now = performance.now(), dt = Math.max(1, now - last.t);
      vx = 0.7 * vx + 0.3 * ((ev.clientX - last.x) / k / R / dt);
      vy = 0.7 * vy + 0.3 * ((ev.clientY - last.y) / k / R / dt);
      last = { x: ev.clientX, y: ev.clientY, t: now };
      set({ yaw: r0.yaw + dx / R, pitch: clampPitch(r0.pitch + dy / R) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!dragged.current) return;
      // Reduced motion, or a drag that stopped before letting go: no inertia.
      if (reduced() || performance.now() - last.t > 80) { settle(); return; }
      // Inertia: the spin carries on and slows (about 0.95 a frame), so a flick sends it round.
      let t0 = performance.now();
      const glide = (t: number) => {
        const dt = t - t0; t0 = t;
        const f = Math.pow(0.95, dt / 16);
        vx *= f; vy *= f;
        const r = rotRef.current;
        set({ yaw: r.yaw + vx * dt, pitch: clampPitch(r.pitch + vy * dt) });
        if (Math.hypot(vx, vy) > 0.00002) raf.current = requestAnimationFrame(glide);
        else settle();
      };
      raf.current = requestAnimationFrame(glide);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (dragged.current) { e.stopPropagation(); e.preventDefault(); dragged.current = false; }
  };
  // Arrow keys turn the globe, from the globe itself or from a school on it. From a school, focus moves to the globe
  // first, so it isn't lost when that school turns round the back.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = (14 * Math.PI) / 180, r = rotRef.current;
    const to = e.key === "ArrowLeft" ? { ...r, yaw: r.yaw - step } : e.key === "ArrowRight" ? { ...r, yaw: r.yaw + step }
      : e.key === "ArrowUp" ? { ...r, pitch: clampPitch(r.pitch - step) } : e.key === "ArrowDown" ? { ...r, pitch: clampPitch(r.pitch + step) } : null;
    if (!to || e.altKey || e.metaKey || e.ctrlKey) return;
    const onSchool = (e.target as Element).closest?.("button.n");
    if (e.target !== e.currentTarget && !onSchool) return;
    e.preventDefault();
    if (onSchool) wrap.current?.focus({ preventScroll: true });
    turn(to, 260);
  };

  const groups = useMemo(() => groupsOf(field), [field]);
  const groupOf = useMemo(() => new Map(groups.flatMap((g) => g.schools.map((s) => [s.id, g.id] as const))), [groups]);

  // Where everything is this frame.
  const near = useMemo(() => new Map(focus ? field.neighbours(focus).map((n) => [n.school.id, n]) : []), [field, focus]);
  const [hovered, setHovered] = useState<string | null>(null);
  const hover = (id: string | null) => { setHovered(id); onHover?.(id); };
  const unhover = (id: string) => { if (hovered === id) hover(null); };
  const hoverId = focus ? null : hovered;
  const pickedGroup = focus || !picked ? null : groups.find((g) => g.id === picked) ?? null;
  const familyLit = useMemo(() => (pickedGroup ? new Set(pickedGroup.schools.map((m) => m.id)) : null), [pickedGroup]);
  const lit = useMemo(() => {
    if (familyLit) return familyLit;
    if (!hoverId) return null;
    const ids = new Set([hoverId]);
    for (const l of field.links) if (l.from === hoverId) ids.add(l.to); else if (l.to === hoverId) ids.add(l.from);
    return ids;
  }, [hoverId, field.links, familyLit]);

  const P = Object.fromEntries(field.schools.map((s) => [s.id, ortho(V[s.id], rot, C, R)]));
  // Label sizes are measured once per school and look, then reused while the globe turns.
  // A hidden copy of every label (in the look it has now) is measured after fonts load and whenever the focus changes.
  const measure = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState(new Map<string, { w: number; h: number }>());
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFonts((t) => t + 1));
    return () => { alive = false; };
  }, []);
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      const m = new Map<string, { w: number; h: number }>();
      measure.current?.querySelectorAll<HTMLElement>("[data-k]").forEach((el) => m.set(el.dataset.k!, { w: el.offsetWidth, h: el.offsetHeight }));
      setSizes(m);
    });
    return () => cancelAnimationFrame(id);
  }, [field, focus, fonts]);

  // The open school's title (and a thinker hanging under it) as drawn, so names keep off it and threads stop short of it.
  const [titleBox, setTitleBox] = useState<{ t: Box; sat: Box | null } | null>(null);
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = wrap.current, t = el?.querySelector(".title");
      if (!el || !t) { setTitleBox((o) => (o ? null : o)); return; }
      const w0 = el.getBoundingClientRect(), k = w0.width / W || 1;
      const box = (r: DOMRect): Box => ({ x: (r.left - w0.left) / k, y: (r.top - w0.top) / k, w: r.width / k, h: r.height / k });
      const sat = t.querySelector(".sat");
      const next = { t: box(t.getBoundingClientRect()), sat: sat ? box(sat.getBoundingClientRect()) : null };
      setTitleBox((o) => (o && JSON.stringify(o) === JSON.stringify(next) ? o : next));
    });
    return () => cancelAnimationFrame(id);
  }, [focus, fonts, children, C[0], C[1], W]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = (id: string) => splitName(field.getSchool(id)!.name).short;
  // canvas comment 3: a long name pulled into the ring wraps to two lines, so it fits inside the globe without the title
  const wrapIt = (id: string) => pullOn && near.has(id) && label(id).length > 16;
  const sizeKey = (id: string) => `${id}|${near.has(id) ? 1 : 0}`;
  const sizeOf = (id: string) => sizes.get(sizeKey(id)) ?? { w: label(id).length * (near.has(id) ? 11 : 7.6), h: near.has(id) ? 44 : 19 };
  // the title (F7: and the thinker under it), padded; a guess until it has been measured
  const tBox = titleBox?.t ?? { x: C[0] - 175, y: C[1] - 45, w: 350, h: 100 };
  const pad = (b: Box, d: number): Box => ({ x: b.x - d, y: b.y - d, w: b.w + 2 * d, h: b.h + 2 * d });
  const title: Box[] = focus ? [pad(tBox, 8), ...(titleBox?.sat ? [pad(titleBox.sat, 8)] : [])] : [];
  // A pulled-in neighbour's thread (critic 5, `ringThread`) starts just outside an oval round the title and thinker.
  const tb = titleBox?.sat ? { x: Math.min(tBox.x, titleBox.sat.x), y: tBox.y, w: Math.max(tBox.x + tBox.w, titleBox.sat.x + titleBox.sat.w) - Math.min(tBox.x, titleBox.sat.x), h: titleBox.sat.y + titleBox.sat.h - tBox.y } : tBox;
  // The ring (slice 2 critic gap 1): each neighbour's direction from the focus once the globe has finished turning, so
  // it never wobbles; its dot, name and thread are laid out together, the name on the outer side of its own dot.
  const fixedKey = JSON.stringify(fixed), tbKey = JSON.stringify(tb);
  const ring = useMemo<Record<string, RingSpot>>(() => {
    if (!pullOn || !focus) return {};
    const to = facingRot(V[focus]);
    return layoutRing([...near.keys()].map((id) => { const [x, y] = rotate(V[id], to); return { id, dx: x, dy: -y, ...sizeOf(id), r: 6 }; }),
      C, R * 0.68, R * 0.62, { R, W, H, title: tb, fixed });
  }, [pullOn, focus, near, V, C[0], C[1], R, sizes, tbKey, fixedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const pulled = (id: string) => pullOn && !!ring[id];
  const kPull = ease(pull);
  const Q = (id: string) => {
    const p = P[id];
    if (!pulled(id)) return p;
    // a neighbour round the back starts from the rim in its direction
    const dx = p.x - C[0], dy = p.y - C[1], l = Math.hypot(dx, dy) || 1;
    const s = p.z > 0 ? p : { x: C[0] + (dx / l) * R, y: C[1] + (dy / l) * R, z: 0 };
    const g = ring[id];
    return { x: s.x + (g.x - s.x) * kPull, y: s.y + (g.y - s.y) * kPull, z: p.z > 0 ? 1 : kPull };
  };
  // Tab order: the ring first, clockwise from the top; then the rest nearest the centre first (at the last rest).
  const tabRank = useMemo(() => {
    const clock = (id: string) => { const [x, y] = ring[id].out; return (Math.atan2(x, -y) + TAU) % TAU; };
    const ids = field.schools.map((s) => s.id);
    const z = Object.fromEntries(ids.map((id) => [id, rotate(V[id], rest)[2]]));
    ids.sort((a, b) => (ring[a] ? 0 : 1) - (ring[b] ? 0 : 1) || (ring[a] && ring[b] ? clock(a) - clock(b) : z[b] - z[a]));
    return new Map(ids.map((id, i) => [id, i]));
  }, [field, V, rest, ring]);
  const front = field.schools
    .filter((s) => s.id !== focus && (P[s.id].z > 0 || pulled(s.id)))
    .sort((a, b) => tabRank.get(a.id)! - tabRank.get(b.id)!);
  const back = field.schools.filter((s) => s.id !== focus && P[s.id].z <= 0 && !pulled(s.id));
  // hover (owner, 28 Nov): every school linked to the hovered one gets its name, wherever it sits on the front
  const hoverNb = hoverId && !familyLit && lit ? lit : null;
  // A thread is drawn only when both its ends are dots you can see on the front (critic r3: no thread fading off to
  // nowhere). A hovered school counts the links that therefore show no thread, so hover never looks dead.
  const SEEN = 0.1;
  const hoverLinks = hoverNb ? [...hoverNb].filter((id) => id !== hoverId) : [];
  const roundBack = hoverLinks.filter((id) => P[id].z <= SEEN).length;
  // slice 2 critic r5: plain words for the links that run to the globe's far side
  const roundBackText = !roundBack ? "" : roundBack === hoverLinks.length
    ? `${roundBack === 1 ? "1 link" : `${roundBack} links`} on the far side`
    : `${roundBack} more on the far side`;
  const rOf = (id: string) => (near.has(id) ? 6 : focus ? 2.5 : (compact ? 2.2 : 2.6) + 1.6 * P[id].z);

  // Labels: neighbours (and a hovered school's links) first, then the nearest the front; none for the rim band, where
  // names would squash. A hovered school's link right at the edge (still fading in) is named only if there is room.
  const minZ = compact ? 0.42 : 0.34;
  // Phone (S4, F5): a dot closer than 44 px to one nearer the front steps aside, so every dot left has a 44 px tap
  // area of its own; it is still in the list under the globe, and turning the globe brings it back.
  const crowd = new Set<string>();
  if (compact) {
    const kept: { x: number; y: number }[] = [];
    for (const s of [...front].sort((a, b) => P[b.id].z - P[a.id].z)) {
      const q = Q(s.id);
      if (kept.some((k) => Math.hypot(k.x - q.x, k.y - q.y) < 44)) crowd.add(s.id);
      else kept.push(q);
    }
  }
  // A long name's size on two lines (split at the space nearest its middle), for a hover with no one-line spot off the
  // lines (slice 2 critic r5).
  // shortcut: the wrapped size is a guess from the character count, measure it if a wrapped name ever misplaces
  const wrapped = (id: string, z: { w: number; h: number }) => {
    const t = label(id), sp = [...t.matchAll(/ /g)].map((m) => m.index!);
    if (t.length < 14 || near.has(id) || !sp.length) return undefined;
    const cut = sp.sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0];
    return { w: Math.ceil((Math.max(cut, t.length - cut - 1) / t.length) * z.w) + 6, h: Math.round(z.h * 1.9) };
  };
  // The names the globe shows at rest (the same call as at rest), so a hover keeps every one of them.
  const restNamed = new Set<string>();
  if (hoverNb) {
    const rw = front.filter((s) => !crowd.has(s.id) && P[s.id].z > minZ).sort((a, b) => P[b.id].z - P[a.id].z)
      .filter((s, i) => !compact || i < 8)
      .map((s) => { const q = Q(s.id), z = sizeOf(s.id); return { id: s.id, x: q.x, y: q.y, r: rOf(s.id), w: z.w, h: z.h, must: false }; });
    const ids = new Set(rw.map((w) => w.id));
    const rp = front.filter((s) => !ids.has(s.id) && !crowd.has(s.id)).map((s) => ({ id: s.id, ...Q(s.id) }));
    for (const id of Object.keys(placeSpinLabels(rw, [...fixed, ...title], C, W, H, R, rp, [], compact ? { sidesOnly: true, dotPad: 12 } : { dotPad: 10 }))) restNamed.add(id);
  }
  // Hover (slice 2 critic r5): every name the globe shows at rest keeps showing, dimmed, and must find a spot off the
  // hovered school's lines; its linked schools are named first.
  const wanted = front
    .filter((s) => !crowd.has(s.id))
    .filter((s) => near.has(s.id) || hoverNb?.has(s.id) || (!focus && P[s.id].z > (familyLit ? 0.15 : minZ)))
    .filter((s) => !hoverNb || hoverNb.has(s.id) || restNamed.has(s.id))
    // a picked group names only its own schools (the others' names are hidden), so only they take room (L68)
    .filter((s) => !familyLit || familyLit.has(s.id))
    .sort((a, b) => (near.has(a.id) || hoverNb?.has(a.id) ? 0 : 1) - (near.has(b.id) || hoverNb?.has(b.id) ? 0 : 1) || (a.id === hoverId ? -1 : b.id === hoverId ? 1 : 0) || P[b.id].z - P[a.id].z)
    // the phone shows at most 8 names at a time, the ones nearest the front (critic r2)
    .filter((s, i) => !compact || i < 8)
    .map((s) => { const q = Q(s.id), z = sizeOf(s.id); return { id: s.id, x: q.x, y: q.y, r: rOf(s.id), w: s.id === hoverId && roundBack ? Math.max(z.w, Math.ceil(roundBackText.length * 5.9)) : z.w, h: z.h + (s.id === hoverId && roundBack ? 18 : 0), must: near.has(s.id) || (!!hoverNb?.has(s.id) && P[s.id].z > 0.15) || (!!hoverNb && restNamed.has(s.id)), out: pulled(s.id) ? ring[s.id].out : undefined, far: s.id === hoverId, alt: hoverId && s.id !== hoverId ? wrapped(s.id, z) : undefined }; });
  // the hovered school's lines, which names keep off (slice 2 critic r5: a line is never cut by a name)
  const hoverPts = hoverId ? field.links.filter((l) => (l.from === hoverId || l.to === hoverId) && P[l.from].z > SEEN && P[l.to].z > SEEN)
    .flatMap((l) => arcPoints(V[l.from], V[l.to], rot, C, R, 48)) : [];
  // Hover: a linked school round the back is named just inside the rim in its direction (canvas comment 3), so
  // nothing sits outside the globe. Laptop only; the phone has no hover.
  // Slice 2 critic r5: each name keeps off the hovered school's lines and the rim names before it, trying the side
  // towards the middle first, then over or under its dot, then the outer side.
  const rimTaken: Box[] = [];
  const rim = !compact && hoverNb
    ? back.filter((s) => hoverNb.has(s.id) && s.id !== hoverId).map((s) => {
      const p = P[s.id], dx = p.x - C[0], dy = p.y - C[1], { w, h } = sizeOf(s.id), a0 = Math.atan2(dy, dx);
      // near the top or bottom the name goes under or over the dot, so it stays in too
      const vIn = Math.abs(dy) > Math.abs(dx) * 1.4 ? (dy < 0 ? "below" : "above") : null;
      type Spot = { x: number; y: number; right: boolean; v: "below" | "above" | null; box: Box };
      const spots: Spot[] = [];
      // and if every side meets a line, the dot slides a little along the rim (it only shows the direction)
      for (const da of [0, 0.05, -0.05, 0.1, -0.1, 0.16, -0.16]) {
        const x = C[0] + Math.cos(a0 + da) * (R - 10), y = C[1] + Math.sin(a0 + da) * (R - 10);
        const at = (right: boolean, v: "below" | "above" | null): Spot => ({ x, y, right, v, box: v ? { x: x - w / 2, y: v === "below" ? y + 8 : y - 28, w, h } : right ? { x: x + 10, y: y - 9, w, h } : { x: x - 10 - w, y: y - 9, w, h } });
        spots.push(...(vIn ? [at(dx < 0, vIn), at(dx < 0, null), at(dx >= 0, null), at(dx < 0, vIn === "below" ? "above" : "below")]
          : [at(dx < 0, null), at(dx < 0, "below"), at(dx < 0, "above"), at(dx >= 0, null)]));
      }
      const inG = (b: Box) => [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].every(([a, c]) => Math.hypot(a - C[0], c - C[1]) <= R - 2);
      const cost = (b: Box) => hoverPts.filter((q) => q.x > b.x - 3 && q.x < b.x + b.w + 3 && q.y > b.y - 3 && q.y < b.y + b.h + 3).length * 100 +
        [...rimTaken, ...fixed, ...title].filter((t) => b.x < t.x + t.w + 4 && t.x < b.x + b.w + 4 && b.y < t.y + t.h + 2 && t.y < b.y + b.h + 2).length * 1000 + (inG(b) ? 0 : 5000);
      const best = spots.map((sp, i) => ({ sp, c: cost(sp.box) + i })).sort((a, b) => a.c - b.c)[0].sp;
      rimTaken.push(best.box);
      return { s, ...best };
    })
    : [];

  const ringThreads = new Map(pullOn ? [...near.keys()].filter(pulled).map((id) => [id, ringThread(tb, Q(id), rOf(id))] as const) : []);
  const wantedIds = new Set(wanted.map((w) => w.id));
  const plain = front.filter((s) => !wantedIds.has(s.id) && !crowd.has(s.id)).map((s) => ({ id: s.id, ...Q(s.id) }));
  // A name keeps 10 px off any other school's dot on the laptop (critic r4: "Drum and bass" ran into Techno's dot and
  // read as one line), 12 px on the phone.
  // A ring name (pulled in) keeps the spot the ring layout gave it, beside its own dot, and travels with the dot while it
  // is pulled in; every other name is placed here.
  const placed = placeSpinLabels(wanted.filter((w) => !pulled(w.id)), [...fixed, ...title, ...rim.map((r) => r.box), ...wanted.filter((w) => pulled(w.id)).map((w) => ring[w.id].label.rect)], C, W, H, R, plain, hoverPts, compact ? { sidesOnly: true, dotPad: 12 } : { dotPad: 10 });
  for (const w of wanted) if (pulled(w.id)) { const l = ring[w.id].label; placed[w.id] = { ...l, rect: { ...l.rect, x: w.x + l.left, y: w.y + l.top } }; }
  // A dot without a name of its own that still lands under a name (one that had to show) steps aside while it does; in
  // an open ring also one just beside a name, so a faint dot never reads as part of it ("Afrobeat •").
  const px = pullOn ? 14 : 3, py = pullOn ? 6 : 3;
  const under = new Set(plain.filter((d) => [...Object.values(placed).map((p) => p.rect), ...rim.map((r) => r.box)].some((b) => d.x > b.x - px && d.x < b.x + b.w + px && d.y > b.y - py && d.y < b.y + b.h + py)).map((d) => d.id));

  const paths = field.links.map((l) => {
    const isF = l.from === focus || l.to === focus;
    const cls = ["th", isF && "focus", isF && l.type === "against" && "against", isF && l.type === "built-then-against" && "mixed", !!focus && !isF && "rest", lit && lit.has(l.from) && lit.has(l.to) && (hoverId === l.from || hoverId === l.to) && !familyLit && "lit", !!familyLit && familyLit.has(l.from) && familyLit.has(l.to) && "grp"]
      .filter(Boolean).join(" ");
    const key = `${l.from}-${l.to}`;
    const hv = !focus && !!hoverId && (l.from === hoverId || l.to === hoverId);
    if (pullOn && isF) return { key, cls, free: true, d: ringThreads.get(l.from === focus ? l.to : l.from)?.d ?? "" };
    // L79 (owner): the resting globe draws no link lines, on the laptop and the phone. A school's lines show only while it
    // is hovered or focused (or open, above); a picked group lights its members with no lines between them.
    if (!focus && !(hoverId && (l.from === hoverId || l.to === hoverId))) return { key, cls, d: "" };
    // threads that would run to a neighbour's old place on the sphere go while it is pulled in
    if (pullOn && (pulled(l.from) || pulled(l.to))) return { key, cls, d: "" };
    if (P[l.from].z <= SEEN || P[l.to].z <= SEEN) return { key, cls, d: "" };
    return { key, cls, hv, d: arcPath(V[l.from], V[l.to], rot, C, R) };
  }).filter((p) => p.d);

  const grat = graticule(rot, C, R);

  // The picked group's name (L68). The lighting already shows which schools belong (T87), so the name only has to sit
  // by a lit cluster of its own, and never read as one school's caption (critic r4): at the cluster's centre when
  // there is room, otherwise just inside the rim nearest the cluster. Either way it keeps well clear of every name
  // and dot, off the group's threads where it can, and within reach of a member (70 px laptop, 40 px phone).
  let region: { id: string; name: string; x: number; y: number; w: number; h: number } | null = null;
  // A school under the pointer is the story while it lasts, so the name steps aside (L68: none on a school hover).
  // Slice 2 critic r3 gap 5: on the laptop the list beside the globe already names the picked group (and lights its
  // schools), so the name over the globe goes; the phone, whose list sits under the globe, keeps it.
  if (pickedGroup && !hoverId && compact) {
    const g = pickedGroup, ids = familyLit!;
    const on = front.filter((m) => ids.has(m.id) && P[m.id].z > 0.2 && !crowd.has(m.id) && !under.has(m.id));
    const names = Object.values(placed).map((p) => p.rect);
    const w = g.name.length * (compact ? 7.5 : 9.6) + 8, h = compact ? 12 : 16, maxD = compact ? 40 : 70;
    const threadPts = field.links.filter((l) => ids.has(l.from) && ids.has(l.to) && P[l.from].z > SEEN && P[l.to].z > SEEN)
      .flatMap((l) => arcPoints(V[l.from], V[l.to], rot, C, R, 24));
    const mid = (ms: typeof on) => [ms.reduce((t, m) => t + P[m.id].x, 0) / ms.length, ms.reduce((t, m) => t + P[m.id].y, 0) / ms.length];
    const fits = (x: number, y: number, clearOfThreads: boolean) => {
      const box = { x: x - w / 2, y: y - h / 2, w, h };
      const hits = (b: Box, px: number, py: number) => box.x < b.x + b.w + px && b.x < box.x + box.w + px && box.y < b.y + b.h + py && b.y < box.y + box.h + py;
      if ([[box.x, box.y], [box.x + w, box.y], [box.x, box.y + h], [box.x + w, box.y + h]].some(([cx, cy]) => Math.hypot(cx - C[0], cy - C[1]) > R - 6)) return false;
      // wide margins round names and dots, so it never sits tucked under or beside one school as if it were its caption
      if (names.some((b) => hits(b, 20, 16)) || fixed.some((b) => hits(b, 8, 5)) || front.some((m) => hits({ x: P[m.id].x, y: P[m.id].y, w: 0, h: 0 }, 16, 12))) return false;
      if (clearOfThreads && threadPts.some((q) => q.x > box.x - 3 && q.x < box.x + w + 3 && q.y > box.y - 3 && q.y < box.y + h + 3)) return false;
      const reach = Math.min(...on.map((m) => Math.hypot(Math.max(box.x - P[m.id].x, 0, P[m.id].x - box.x - w), Math.max(box.y - P[m.id].y, 0, P[m.id].y - box.y - h))));
      return reach <= maxD;
    };
    // the clusters: the whole group on the front, then members within 130 px of one another, biggest first
    const clusters = on.length ? [on, ...on.map((a) => on.filter((m) => Math.hypot(P[m.id].x - P[a.id].x, P[m.id].y - P[a.id].y) < 130)).sort((p, q) => q.length - p.length)] : [];
    // "the centre": the middle itself, then spots up to 48 px across and 36 px up or down from it, nearest first
    const centre = [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => [-3, -2, -1, 0, 1, 2, 3].map((j) => [i * 12, j * 12])).sort((p, q) => Math.hypot(p[0], p[1] * 1.4) - Math.hypot(q[0], q[1] * 1.4));
    const atCentre = (strict: boolean) => {
      for (const c of clusters) { const [cx, cy] = mid(c); for (const [dx, dy] of centre) if (fits(cx + dx, cy + dy, strict)) return { x: cx + dx, y: cy + dy }; }
    };
    const atRim = (strict: boolean) => {
      for (const c of clusters) {
        const [cx, cy] = mid(c), t0 = Math.atan2(cy - C[1], cx - C[0]);
        for (let i = 0; i <= 30; i++) for (const sgn of i ? [1, -1] : [1]) {
          const t = t0 + sgn * i * (Math.PI / 60), ux = Math.cos(t), uy = Math.sin(t);
          // the farthest point in that direction where the whole name is still inside the rim
          let r = R - 10;
          while (r > 0 && [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].some(([dx, dy]) => Math.hypot(ux * r + dx, uy * r + dy) > R - 8)) r -= 2;
          const x = C[0] + ux * r, y = C[1] + uy * r;
          if (fits(x, y, strict)) return { x, y };
        }
      }
    };
    // the centre first, off the threads if it can be (the knock-out mask breaks any thread behind it otherwise)
    const spot = atCentre(true) ?? atCentre(false) ?? atRim(true) ?? atRim(false);
    if (spot) region = { id: g.id, name: g.name, x: spot.x, y: spot.y, w, h };
  }

  const knock: Box[] = [...Object.values(placed).map((p) => p.rect), ...rim.map((r) => r.box), ...(region ? [{ x: region.x - region.w / 2, y: region.y - region.h / 2, w: region.w, h: region.h }] : [])];

  // Phone (S4, F5): the buttons take no taps; a tap is resolved here. Within 22 px of a dot it is that dot's (dots are
  // at least 44 px apart, see `crowd`, so each has a 44 px disc nobody shares); then a tap on a name is its school's;
  // then the nearest dot within 34 px.
  const onTap = (e: React.MouseEvent) => {
    // a keyboard Enter on a school's button arrives here too (detail 0); its own onClick has handled it
    if (!compact || !wrap.current || e.detail === 0) return;
    const r = wrap.current.getBoundingClientRect(), k = r.width / W || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    const live = front.filter((s) => !under.has(s.id) && !crowd.has(s.id)).map((s) => { const q = Q(s.id); return { id: s.id, d: Math.hypot(q.x - x, q.y - y), b: placed[s.id]?.rect }; });
    const dot = live.sort((p, q) => p.d - q.d)[0];
    const onName = live.find((s) => s.b && x >= s.b.x - 4 && x <= s.b.x + s.b.w + 4 && y >= s.b.y - 4 && y <= s.b.y + s.b.h + 4);
    const id = dot && dot.d <= 22 ? dot.id : onName ? onName.id : dot && dot.d <= 34 ? dot.id : null;
    if (id) onOpen(id);
  };

  return (
    <div
      ref={wrap}
      onClick={compact ? onTap : undefined}
      className={["globe", "spin", compact && "compact", lit && !familyLit && "hovering", familyLit && "fam-lit"].filter(Boolean).join(" ")}
      data-gx={C[0]} data-gy={C[1]} data-gr={R}
      onPointerDown={onPointerDown}
      onClickCapture={onClickCapture}
      onKeyDown={onKeyDown}
      tabIndex={inert ? -1 : 0}
      role="group"
      aria-label="The globe. Drag or use the arrow keys to turn it; Tab goes through the schools you can see."
    >
      <svg className="threads" aria-hidden="true" width={W} height={H}>
        <defs>
          <radialGradient id={`${idPrefix}-lit`} cx="38%" cy="32%" r="75%">
            <stop offset="0" stopColor="#e9e2d4" stopOpacity=".06" />
            <stop offset=".6" stopColor="#e9e2d4" stopOpacity=".03" />
            <stop offset="1" stopColor="#e9e2d4" stopOpacity="0" />
          </radialGradient>
          {/* critic 3: threads fade out towards the rim instead of running along it */}
          <radialGradient id={`${idPrefix}-edge`} gradientUnits="userSpaceOnUse" cx={C[0]} cy={C[1]} r={r1(R)}>
            <stop offset=".72" stopColor="#fff" />
            <stop offset=".96" stopColor="#000" />
          </radialGradient>
          {/* …and stop short of every name, including the hover's rim names and the group names */}
          <mask id={`${idPrefix}-ko`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect width={W} height={H} fill={`url(#${idPrefix}-edge)`} />
            {knock.map((b, i) => <rect key={i} x={r1(b.x - 9)} y={r1(b.y - 5)} width={r1(b.w + 18)} height={r1(b.h + 10)} rx="8" fill="#000" />)}
          </mask>
        </defs>
        <circle cx={C[0]} cy={C[1]} r={r1(R)} fill={`url(#${idPrefix}-lit)`} />
        <path className="grat" d={grat} />
        <circle className="rim" cx={C[0]} cy={C[1]} r={r1(R)} />
        {/* keyboard focus on the globe: a thin brass ring just outside the rim, gone while a school is hovered */}
        <circle className="fring" cx={C[0]} cy={C[1]} r={r1(R + 8)} />
        {back.filter((s) => !rim.some((r) => r.s.id === s.id)).map((s) => (
          <circle key={s.id} className={["bk", lit?.has(s.id) && "lit", near.has(s.id) && "near"].filter(Boolean).join(" ")} cx={r1(P[s.id].x)} cy={r1(P[s.id].y)} r={compact ? 1.4 : 1.8} />
        ))}
        <g mask={`url(#${idPrefix}-ko)`}>
          {paths.filter((p) => !p.free && !("hv" in p && p.hv)).map((p) => <path key={p.key} className={p.cls} d={p.d} />)}
        </g>
        {/* the hovered school's lines run unbroken, dot to dot; the names keep off them instead (slice 2 critic r5) */}
        {paths.filter((p) => "hv" in p && p.hv).map((p) => <path key={p.key} className={p.cls} d={p.d} />)}
        {/* slice 2 critic gap 1: a ring thread never runs through a name; where the layout could not route one clear, the
            name knocks it out (a tight box, so the thread reads as passing behind) */}
        <mask id={`${idPrefix}-kr`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          <rect width={W} height={H} fill="#fff" />
          {Object.values(placed).map((p, i) => <rect key={i} x={r1(p.rect.x - 2)} y={r1(p.rect.y - 1)} width={r1(p.rect.w + 4)} height={r1(p.rect.h + 2)} rx="4" fill="#000" />)}
        </mask>
        <g mask={`url(#${idPrefix}-kr)`}>
          {paths.filter((p) => p.free).map((p) => <path key={p.key} className={p.cls} d={p.d} />)}
        </g>
      </svg>
      <main inert={inert}>
        {front.map((s) => {
          const p = Q(s.id), st = states.get(s.id), v = st === "started" || st === "explored", pl = placed[s.id], n = near.get(s.id);
          // a school lit by a hover or a group shows at full strength wherever it sits (critic r3: Afrobeats at the rim)
          const fade = pulled(s.id) || (lit?.has(s.id) && !familyLit) ? Math.min(1, pulled(s.id) ? 0.15 + p.z : 1) : Math.min(1, p.z / 0.18);
          const cls = ["n", n && "t1", !!focus && !n && "rest", v && "v", st === "explored" && "xp", lit?.has(s.id) && "lit", !pl && "nolabel", (under.has(s.id) || crowd.has(s.id)) && "under"].filter(Boolean).join(" ");
          const why = n ? n.link.reason || n.reason : "";
          return (
            <button key={s.id} type="button" className={cls} style={{ left: r1(p.x), top: r1(p.y), opacity: Math.round(fade * 100) / 100 }} data-id={s.id} data-group={groupOf.get(s.id)}
              onClick={() => { hover(null); onOpen(s.id); }}
              onMouseEnter={() => hover(s.id)} onMouseLeave={() => unhover(s.id)}
              onFocus={() => hover(s.id)} onBlur={() => unhover(s.id)}
              aria-label={`${s.name}${n ? `, ${n.verb}${why ? `: ${why}` : ""}` : ""}${v ? `, ${stateLabel(st, field.words.allSeen)}` : ""}`}
            >
              <i className="dot" style={{ width: r1(2 * rOf(s.id)), height: r1(2 * rOf(s.id)) }} />
              <span className={pl ? "lb placed" : "lb"} aria-hidden="true"
                style={pl ? { left: r1(pl.left), top: r1(pl.top), textAlign: pl.text, alignItems: pl.text === "right" ? "flex-end" : pl.text === "center" ? "center" : "flex-start" } : undefined}
              >
                <b className={wrapIt(s.id) || pl?.wrap ? "wrap" : undefined} style={pl?.wrap ? { maxWidth: pl.wrap } : undefined}>{label(s.id)}</b>
                {n && <em>{n.verb}</em>}
                {s.id === hoverId && roundBack > 0 && <em className="rb">{roundBackText}</em>}
              </span>
            </button>
          );
        })}
        {rim.map(({ s, x, y, right, v }) => (
          <span key={s.id} className="n rimn lit" style={{ left: r1(x), top: r1(y) }} aria-hidden="true">
            <i className="dot" style={{ width: 6, height: 6 }} />
            <span className="lb placed" style={v ? { left: 0, top: v === "below" ? 8 : -28, transform: "translateX(-50%)", textAlign: "center", alignItems: "center" } : right ? { left: 10, top: -9 } : { right: 10, left: "auto", top: -9, textAlign: "right", alignItems: "flex-end" }}>
              <b>{label(s.id)}</b>
            </span>
          </span>
        ))}
        {/* the list (or the phone's heading) is the control and says which group is picked, so the name is a label */}
        {region && <span className="region" style={{ left: r1(region.x), top: r1(region.y) }} data-group={region.id} aria-hidden="true">{region.name}</span>}
        {children}
      </main>
      <div className="measure" ref={measure} aria-hidden="true">
        {field.schools.map((s) => (
          <span key={s.id} className={near.has(s.id) ? "n t1" : "n"}>
            <span className="lb" data-k={sizeKey(s.id)}><b className={wrapIt(s.id) ? "wrap" : undefined}>{label(s.id)}</b>{near.has(s.id) && <em>{near.get(s.id)!.verb}</em>}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** The whole map as a list beside the globe, titled "Genre groups" or "Eras" (L66); at rest it is what names the
 * groups (L68). Hovering or focusing a row picks that group for as long as it lasts; a click keeps it picked, turns the
 * globe to it and lists its schools.
 *
 * `onEdge` gets the right edge of the list's visible text (title, hint and group names, in stage px), so the laptop can
 * centre the globe in the room the eye sees, not the room the list's box takes (critic r4). */
export function GlobeIndex({ field, onPick, onTurn, onOpen, onEdge, states }: {
  field: Field; onPick: (id: string | null) => void; onTurn: (v: Vec3) => void; onOpen: (id: string) => void; onEdge?: (x: number) => void; states: Map<string, SchoolState>;
}) {
  const groups = groupsOf(field);
  const [open, setOpen] = useState<string | null>(null);
  const heading = field.families.length ? "Genre groups" : "Eras";
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el || !onEdge) return;
    const measure = () => {
      const r = el.getBoundingClientRect(), k = r.width / (el.offsetWidth || 1);
      if (!r.width) return;
      const range = document.createRange();
      const right = Math.max(...[...el.querySelectorAll(".gt h2, .gt p, .gh span")].map((t) => { range.selectNodeContents(t); return range.getBoundingClientRect().right; }));
      onEdge(Math.round(el.offsetLeft + (right - r.left) / k));
    };
    measure();
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    return () => { alive = false; };
  }, [field.id]); // eslint-disable-line react-hooks/exhaustive-deps -- measured once per topic (the text only changes with it)
  return (
    <nav ref={nav} className="gindex" aria-label={heading} onPointerDown={(e) => e.stopPropagation()} onMouseLeave={() => onPick(open)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onPick(open); }}>
      <div className="gt">
        <h2>{heading}</h2>
        <p>Pick one to find it on the globe</p>
      </div>
      <ul>
        {groups.filter((g) => g.schools.length).map((g) => (
          <li key={g.id} className={open === g.id ? "open" : undefined}>
            <button type="button" className="gh" aria-expanded={open === g.id} data-group={g.id}
              onMouseEnter={() => onPick(g.id)} onFocus={() => onPick(g.id)}
              onClick={() => {
                const next = open === g.id ? null : g.id;
                setOpen(next); onPick(next ?? g.id);
                if (next) onTurn(centroid(g.schools.map((s) => vec(field.positions[s.id]))));
              }}
            >
              <span>{g.name}</span>
            </button>
            {open === g.id && (
              // slice 2 user test F6: a long group (music's Electronic, 20) lists in two columns, so all of it fits above the fold
              // (filled down the first column, then the second, so reading and Tab order agree)
              <ul className={g.schools.length > 10 ? "gl two" : "gl"} style={g.schools.length > 10 ? { gridTemplateRows: `repeat(${Math.ceil(g.schools.length / 2)}, auto)` } : undefined}>
                {g.schools.map((s) => (
                  <li key={s.id}>
                    <button type="button" className={states.get(s.id) && states.get(s.id) !== "new" ? "v" : undefined}
                      onClick={() => onOpen(s.id)}>
                      {splitName(s.name).short}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
