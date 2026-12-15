// The globe you spin (L62, L65): orthographic. Turn the sphere by yaw (round the vertical axis) and pitch (tilt
// towards you), then drop z; the front half (z > 0) shows. Pure functions, no DOM.
import type { Vec3 } from "./globe";

export type Rot = { yaw: number; pitch: number };
export type Ortho = { x: number; y: number; z: number };

const MAXP = (85 * Math.PI) / 180;
export const clampPitch = (p: number) => Math.max(-MAXP, Math.min(MAXP, p));

export function rotate([x, y, z]: Vec3, { yaw, pitch }: Rot): Vec3 {
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
}

export function ortho(v: Vec3, rot: Rot, C: [number, number], R: number): Ortho {
  const [x, y, z] = rotate(v, rot);
  return { x: C[0] + R * x, y: C[1] - R * y, z };
}

/** The turn that brings v to the front centre. */
export function facingRot([x, y, z]: Vec3): Rot {
  const yaw = Math.atan2(-x, z);
  return { yaw, pitch: clampPitch(Math.atan2(y, Math.hypot(x, z))) };
}

/** Shortest way round from a to b (yaw wraps). */
export function lerpRot(a: Rot, b: Rot, t: number): Rot {
  let d = (b.yaw - a.yaw) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return { yaw: a.yaw + d * t, pitch: a.pitch + (b.pitch - a.pitch) * t };
}

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The mean direction of a set of points (the densest side), or the front if they cancel out. */
export function centroid(vs: Vec3[]): Vec3 {
  const s: Vec3 = [0, 0, 0];
  for (const v of vs) { s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; }
  return Math.hypot(...s) < 1e-6 ? [0, 0, 1] : norm(s);
}

/** Points along the great-circle arc from a to b that are on the front half (for hit tests). */
export function arcPoints(a: Vec3, b: Vec3, rot: Rot, C: [number, number], R: number, steps = 32): Ortho[] {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const om = Math.acos(dot), so = Math.sin(om) || 1, out: Ortho[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
    const p = ortho(norm([a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2]), rot, C, R);
    if (p.z > 0.02) out.push(p);
  }
  return out;
}

/** A great-circle arc from a to b, as SVG path pieces on the front half only. */
export function arcPath(a: Vec3, b: Vec3, rot: Rot, C: [number, number], R: number, steps = 24): string {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const om = Math.acos(dot), so = Math.sin(om) || 1;
  let d = "", on = false;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
    const p = ortho(norm([a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2]), rot, C, R);
    if (p.z > 0.02) { d += `${on ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; on = true; } else on = false;
  }
  return d;
}

/** Faint meridians and parallels, front half only: the cue that the globe turns. */
export function graticule(rot: Rot, C: [number, number], R: number): string {
  const D = Math.PI / 180, out: string[] = [];
  const line = (pts: Vec3[]) => {
    let d = "", on = false;
    for (const v of pts) {
      const p = ortho(v, rot, C, R);
      if (p.z > 0) { d += `${on ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; on = true; } else on = false;
    }
    if (d) out.push(d);
  };
  for (let lon = 0; lon < 180; lon += 30) {
    const pts: Vec3[] = [];
    for (let t = 0; t <= 360; t += 6) pts.push([Math.cos(t * D) * Math.sin(lon * D), Math.sin(t * D), Math.cos(t * D) * Math.cos(lon * D)]);
    line(pts);
  }
  for (const lat of [-60, -30, 0, 30, 60]) {
    const pts: Vec3[] = [];
    for (let t = 0; t <= 360; t += 6) pts.push([Math.cos(lat * D) * Math.sin(t * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(t * D)]);
    line(pts);
  }
  return out.join("");
}

export type Box = { x: number; y: number; w: number; h: number };
/** `out`: the outward direction (a pulled-in neighbour's spoke); its label tries that side first. */
/** `far`: the hovered school, whose name may sit further out to find a gap between its many lines; `alt`: the name's
 * size wrapped onto two lines, tried when no one-line spot keeps off the lines. */
export type SpinLabelIn = { id: string; x: number; y: number; r: number; w: number; h: number; must: boolean; out?: [number, number]; far?: boolean; alt?: { w: number; h: number } };
export type SpinLabel = { left: number; top: number; text: "left" | "right" | "center"; rect: Box; wrap?: number };

/**
 * Calm labels for a turning globe: four places round the dot (outward side first), first one that hits nothing wins,
 * otherwise no label (the dot stays and shows its name on hover). Stable from frame to frame. Nodes come in priority
 * order; `dots` are the other visible dots (unlabelled ones), which a label keeps off too, and `lines` are points along
 * threads that must not run through a name (an open school's threads to its ring).
 */
export function placeSpinLabels(nodes: SpinLabelIn[], fixed: Box[], C: [number, number], W: number, H: number, R = Infinity, dots: { id: string; x: number; y: number }[] = [], lines: { x: number; y: number }[] = [], opts: { sidesOnly?: boolean; dotPad?: number } = {}): Record<string, SpinLabel> {
  // sidesOnly (the phone, critic r2): a name sits right of its dot, or left only where the right side would leave the
  // globe or the screen; if that one place collides it is hidden, never moved above, below or away from its dot.
  const dp = opts.dotPad ?? 4;
  // canvas comment 3 (owner, 29 Nov): every name sits inside the globe; a box is in when all four corners are
  const corners = (b: Box) => [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]];
  const inGlobe = (b: Box) => corners(b).every(([x, y]) => Math.hypot(x - C[0], y - C[1]) <= R - 4);
  const outside = (b: Box) => corners(b).filter(([x, y]) => Math.hypot(x - C[0], y - C[1]) > R - 4).length * (b.w * b.h) / 4;
  const out: Record<string, SpinLabel> = {};
  const taken: Box[] = [];
  const hit = (a: Box, b: Box, pad: number) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  // a name that must show but fits nowhere goes where it covers least (the card and the screen edge count double, and
  // covering another name is worse than crossing a thread or a dot)
  const all = [...nodes, ...dots];
  const onDot = (n: SpinLabelIn, b: Box) => all.filter((m) => m.id !== n.id && m.x > b.x - dp && m.x < b.x + b.w + dp && m.y > b.y - dp && m.y < b.y + b.h + dp).length;
  // points by a name's own dot don't count: its own lines start there
  const onLine = (b: Box, n?: SpinLabelIn) => lines.filter((p) => (!n || Math.hypot(p.x - n.x, p.y - n.y) > n.r + 8) && p.x > b.x - 3 && p.x < b.x + b.w + 3 && p.y > b.y - 3 && p.y < b.y + b.h + 3).length;
  const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const leastBad = (n: SpinLabelIn, ts: SpinLabel[]) => ts.map((t) => ({ t, c: 200 * onDot(n, t.rect) + 40 * onLine(t.rect, n) +
    2 * fixed.reduce((s, b) => s + over(t.rect, b), 0) + taken.reduce((s, b) => s + (over(t.rect, b) > 0 ? 5000 + over(t.rect, b) : 0), 0) +
    2 * (t.rect.w * t.rect.h - over(t.rect, { x: 4, y: 4, w: W - 8, h: H - 8 })) + (R < Infinity ? 3 * outside(t.rect) : 0) })).sort((p, q) => p.c - q.c)[0].t;
  for (const n of nodes) {
    const g = n.r + 7;
    const right: SpinLabel = { left: g, top: -n.h / 2, text: "left", rect: { x: n.x + g, y: n.y - n.h / 2, w: n.w, h: n.h } };
    const left: SpinLabel = { left: -g - n.w, top: -n.h / 2, text: "right", rect: { x: n.x - g - n.w, y: n.y - n.h / 2, w: n.w, h: n.h } };
    const above: SpinLabel = { left: -n.w / 2, top: -g - n.h, text: "center", rect: { x: n.x - n.w / 2, y: n.y - g - n.h, w: n.w, h: n.h } };
    const below: SpinLabel = { left: -n.w / 2, top: g, text: "center", rect: { x: n.x - n.w / 2, y: n.y + g, w: n.w, h: n.h } };
    const side = (n.out ? n.out[0] : n.x - C[0]) >= 0 ? [right, left] : [left, right];
    const vert = n.out && n.out[1] > 0 ? [below, above] : [above, below];
    // then the four diagonals, the outward ones first (a ring name whose straight spots are all taken)
    const d = g * 0.75, ox = n.out ? n.out[0] : n.x - C[0], oy = n.out ? n.out[1] : n.y - C[1];
    const diag = (sx: number, sy: number): SpinLabel => {
      const x = sx > 0 ? n.x + d : n.x - d - n.w, y = sy > 0 ? n.y + d : n.y - d - n.h;
      return { left: x - n.x, top: y - n.y, text: sx > 0 ? "left" : "right", rect: { x, y, w: n.w, h: n.h } };
    };
    const diags = [[1, 1], [1, -1], [-1, 1], [-1, -1]].sort((p, q) => (q[0] * ox + q[1] * oy) - (p[0] * ox + p[1] * oy)).map(([sx, sy]) => diag(sx, sy));
    const fits = (t: SpinLabel) => t.rect.x >= 4 && t.rect.x + t.rect.w <= W - 4 && inGlobe(t.rect);
    const tries = opts.sidesOnly ? [fits(right) || !fits(left) ? right : left] : [...(n.out && Math.abs(n.out[1]) > Math.abs(n.out[0]) * 0.9 ? [vert[0], side[0], side[1], vert[1]] : [...side, ...vert]), ...diags];
    // a ring name (L65) whose spots next to its dot are all taken also tries them nudged out, then in, along its spoke:
    // a hub with 16–18 neighbours (music's jazz, hip-hop, house, disco at 69 genres) has more names than clean spots (T107)
    if (n.out && !opts.sidesOnly) {
      const base = tries.slice();
      for (const k of [12, -12, 24]) {
        const dx = n.out[0] * k, dy = n.out[1] * k;
        for (const t of base) tries.push({ left: t.left + dx, top: t.top + dy, text: t.text, rect: { ...t.rect, x: t.rect.x + dx, y: t.rect.y + dy } });
      }
    }
    // a name that must show (a hovered school and its neighbours, slice 2 critic r5) whose spots next to its dot all sit
    // on a line also tries every 15° round its dot, a little further out each round, so it finds the gap between lines
    // instead of cutting one
    // (a long name then also tries itself wrapped onto two lines, with `wrap` its width)
    if (n.must && !opts.sidesOnly && lines.length) {
      for (const z of [{ w: n.w, h: n.h, wrap: undefined as number | undefined }, ...(n.alt ? [{ ...n.alt, wrap: n.alt.w }] : [])])
        for (const k of [0, 8, 16, 26, 38, 52, ...(n.far ? [66, 80] : [])]) for (let a = 0; a < 24; a++) {
          const t = (a * Math.PI) / 12, cx = Math.cos(t), cy = Math.sin(t);
          const reach = g + k + Math.min(Math.abs(cx) > 1e-6 ? z.w / 2 / Math.abs(cx) : Infinity, Math.abs(cy) > 1e-6 ? z.h / 2 / Math.abs(cy) : Infinity);
          const x = n.x + cx * reach - z.w / 2, y = n.y + cy * reach - z.h / 2;
          tries.push({ left: x - n.x, top: y - n.y, text: cx > 0.3 ? "left" : cx < -0.3 ? "right" : "center", rect: { x, y, w: z.w, h: z.h }, ...(z.wrap ? { wrap: z.wrap } : {}) });
        }
    }
    const ok = tries.find((t) =>
      t.rect.x >= 4 && t.rect.y >= 4 && t.rect.x + t.rect.w <= W - 4 && t.rect.y + t.rect.h <= H - 4 && inGlobe(t.rect) &&
      !taken.some((b) => hit(t.rect, b, 4)) &&
      !fixed.some((b) => hit(t.rect, b, 6)) &&
      !onDot(n, t.rect) && !onLine(t.rect, n),
    ) ?? (n.must && n.out ? tries.find((t) => // a ring name with no clean spot may cross a thread, never a dot or a name (T107)
      t.rect.x >= 4 && t.rect.y >= 4 && t.rect.x + t.rect.w <= W - 4 && t.rect.y + t.rect.h <= H - 4 && inGlobe(t.rect) &&
      !taken.some((b) => hit(t.rect, b, 4)) && !fixed.some((b) => hit(t.rect, b, 6)) && !onDot(n, t.rect),
    ) : undefined) ?? (n.must ? leastBad(n, tries) : undefined);
    if (ok) { out[n.id] = ok; taken.push(ok.rect); }
  }
  return out;
}

/**
 * Pull-in (L65): an open school's neighbours leave their place on the sphere for a ring round it, each on the spoke
 * that points where it lives, spread so no two crowd. `dirs` are their directions from the focus (screen space,
 * any length). Pure, so the ring is the same every time. Six or fewer spread almost evenly (slice 1 critic:
 * Existentialism's four bunched low). `layoutRing` then sets each one's distance and name.
 */
/** More neighbours than this and the pull-in ring starts from three radii instead of two. */
const HUB = 14;

/** The ring's angles: each neighbour on its own side, spread so no two crowd (sorted round the circle). */
export function ringAngles(dirs: { id: string; dx: number; dy: number }[]): { id: string; t: number }[] {
  const n = dirs.length;
  const a = dirs.map((d, i) => ({ id: d.id, t: Math.hypot(d.dx, d.dy) < 1e-3 ? (i / n) * 2 * Math.PI : Math.atan2(d.dy, d.dx) }))
    .sort((p, q) => p.t - q.t);
  // Few neighbours (six or fewer) spread evenly round the title, each still on its side; more keep a 30° minimum gap.
  const gap = n <= 6 ? (0.86 * 2 * Math.PI) / n : Math.min((2 * Math.PI) / n, 0.52);
  for (let k = 0; k < 200; k++) {
    for (let i = 0; i < n && n > 1; i++) {
      const p = a[i], q = a[(i + 1) % n];
      let d = q.t - p.t;
      if (i === n - 1) d += 2 * Math.PI;
      if (d < gap) { const m = (gap - d) / 2; p.t -= m; q.t += m; }
    }
  }
  return a;
}

type Pt = { x: number; y: number };
/** A pulled-in neighbour's thread (critic 5): one light curve from just outside an oval round the title box `tb` to just
 * short of the neighbour's dot `o` (radius `r`). Null when the dot sits too close to the title for a thread. */
export function ringThread(tb: Box, o: Pt, r: number): { d: string; pts: Pt[] } | null {
  const tc = [tb.x + tb.w / 2, tb.y + tb.h / 2], erx = tb.w / 2 + 12, ery = tb.h / 2 + 12;
  const dx = o.x - tc[0], dy = o.y - tc[1], l0 = Math.hypot(dx, dy) || 1, ux = dx / l0, uy = dy / l0;
  const k = 1 / Math.hypot(ux / erx, uy / ery);
  const sx = tc[0] + ux * k, sy = tc[1] + uy * k, len = Math.hypot(o.x - sx, o.y - sy);
  if (len < 24 || k >= l0) return null;
  const ex = o.x - ((o.x - sx) / len) * (r + 5), ey = o.y - ((o.y - sy) / len) * (r + 5);
  const cx = (sx + ex) / 2 - (ey - sy) * 0.1, cy = (sy + ey) / 2 + (ex - sx) * 0.1;
  const pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40, u = 1 - t; return { x: u * u * sx + 2 * u * t * cx + t * t * ex, y: u * u * sy + 2 * u * t * cy + t * t * ey }; });
  return { d: `M${sx.toFixed(1)} ${sy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, pts };
}

export type RingSpot = { x: number; y: number; out: [number, number]; label: SpinLabel; thread: { d: string; pts: Pt[] } | null };

/**
 * The pull-in ring with its names (L65; slice 2 critic gap 1). Each neighbour keeps its side (its angle from
 * `ringAngles`); this picks how far out its dot sits and where its name goes, together, so that:
 *  - the name sits next to its own dot on the outer side, away from the thread's end (never across the title);
 *  - no thread runs through a name, no name covers a dot, and names keep a clear gap, so a relation word ("fused with
 *    it") stays with its own name;
 *  - everything stays inside the globe and off the card and header.
 * Greedy round the ring, tried from every starting point; the first layout with nothing in the way wins, else the one
 * with the least in the way (a thread that still has to cross a name is knocked out behind it when drawn).
 */
export function layoutRing(items: { id: string; dx: number; dy: number; w: number; h: number; r: number }[], C: [number, number], rx: number, ry: number,
  opts: { R: number; W: number; H: number; title: Box; fixed: Box[] }): Record<string, RingSpot> {
  const n = items.length;
  if (!n) return {};
  const by = new Map(items.map((it) => [it.id, it]));
  const angles = ringAngles(items);
  const { R, W, H, title, fixed } = opts;
  const titlePad = { x: title.x - 8, y: title.y - 8, w: title.w + 16, h: title.h + 16 };
  const base = n > HUB ? [1, 1.15, 1.3] : n > 10 ? [1, 1.17] : [1];
  const KS = [0.78, 0.86, 0.94, 1, 1.08, 1.16, 1.24, 1.32, 1.4];
  const OFF = [0, 18, -18, 36, -36, 54, -54].map((d) => (d * Math.PI) / 180);
  const inGlobe = (b: Box) => [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].every(([x, y]) => Math.hypot(x - C[0], y - C[1]) <= R - 4);
  const hit = (a: Box, b: Box, px: number, py: number) => a.x < b.x + b.w + px && b.x < a.x + a.w + px && a.y < b.y + b.h + py && b.y < a.y + a.h + py;
  const inBox = (p: Pt, b: Box, pad: number) => p.x > b.x - pad && p.x < b.x + b.w + pad && p.y > b.y - pad && p.y < b.y + b.h + pad;
  // every candidate (radius, name spot) for each neighbour, best first: its usual radius, then the nearest others; the
  // name straight out along the spoke, then swung up to 54° either way
  const cands = new Map<string, { k: number; spot: RingSpot; pref: number }[]>();
  angles.forEach((a, i) => {
    const it = by.get(a.id)!, c = Math.cos(a.t), s = Math.sin(a.t), k0 = base[i % base.length];
    const list: { k: number; spot: RingSpot; pref: number }[] = [];
    for (const k of KS) {
      const x = C[0] + rx * k * c, y = C[1] + ry * k * s;
      if (Math.hypot(x - C[0], y - C[1]) > R - 16) continue;
      const thread = ringThread(title, { x, y }, it.r);
      if (!thread) continue;
      const g = it.r + 7, ha = it.w / 2, hb = it.h / 2;
      OFF.forEach((off, j) => {
        const ux = Math.cos(a.t + off), uy = Math.sin(a.t + off);
        const t = g + Math.min(Math.abs(ux) > 1e-6 ? ha / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? hb / Math.abs(uy) : Infinity);
        const bx = x + ux * t - ha, by2 = y + uy * t - hb;
        const rect = { x: bx, y: by2, w: it.w, h: it.h };
        if (rect.x < 4 || rect.y < 4 || rect.x + rect.w > W - 4 || rect.y + rect.h > H - 4 || !inGlobe(rect)) return;
        if (fixed.some((b) => hit(rect, b, 6, 6)) || hit(rect, titlePad, 0, 0)) return;
        const text = ux > 0.35 ? "left" : ux < -0.35 ? "right" : "center";
        list.push({ k, pref: Math.abs(k - k0) * 10 + j, spot: { x, y, out: [c, s], label: { left: bx - x, top: by2 - y, text, rect }, thread } });
      });
    }
    cands.set(a.id, list.sort((p, q) => p.pref - q.pref));
  });
  // what it costs to put this spot next to the ones already placed (0: nothing in the way)
  const cost = (sp: RingSpot, placed: RingSpot[]) => {
    let c = 0;
    const b = sp.label.rect;
    for (const o of placed) {
      if (hit(b, o.label.rect, 6, 8)) c += 1e6;
      if (inBox(o, b, 10) || inBox(sp, o.label.rect, 10)) c += 1e4;
      if (Math.hypot(o.x - sp.x, o.y - sp.y) < 26) c += 1e4;
      for (const p of o.thread?.pts ?? []) if (inBox(p, b, 3)) c += 100;
      for (const p of sp.thread?.pts ?? []) if (inBox(p, o.label.rect, 3)) c += 100;
    }
    return c;
  };
  let best: { total: number; out: Record<string, RingSpot> } | null = null;
  for (let s0 = 0; s0 < n; s0++) {
    const placed: RingSpot[] = [], out: Record<string, RingSpot> = {};
    let total = 0;
    for (let i = 0; i < n; i++) {
      const id = angles[(s0 + i) % n].id, list = cands.get(id)!;
      let pick: RingSpot | null = null, pc = Infinity;
      for (const cd of list) {
        const c = cost(cd.spot, placed);
        if (c === 0) { pick = cd.spot; pc = 0; break; }
        if (c < pc) { pc = c; pick = cd.spot; }
      }
      if (!pick) { // nothing fits inside the globe: its usual place, name straight out
        const it = by.get(id)!, a = angles[(s0 + i) % n], c = Math.cos(a.t), s = Math.sin(a.t);
        const x = C[0] + rx * c, y = C[1] + ry * s;
        pick = { x, y, out: [c, s], label: { left: 10, top: -it.h / 2, text: "left", rect: { x: x + 10, y: y - it.h / 2, w: it.w, h: it.h } }, thread: ringThread(title, { x, y }, it.r) };
        pc = 1e7;
      }
      total += pc; placed.push(pick); out[id] = pick;
    }
    if (!best || total < best.total) best = { total, out };
    if (total === 0) break;
  }
  return best!.out;
}
