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
export type SpinLabelIn = { id: string; x: number; y: number; r: number; w: number; h: number; must: boolean; out?: [number, number] };
export type SpinLabel = { left: number; top: number; text: "left" | "right" | "center"; rect: Box };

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
  const onLine = (b: Box) => lines.filter((p) => p.x > b.x - 3 && p.x < b.x + b.w + 3 && p.y > b.y - 3 && p.y < b.y + b.h + 3).length;
  const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const leastBad = (n: SpinLabelIn, ts: SpinLabel[]) => ts.map((t) => ({ t, c: 200 * onDot(n, t.rect) + 40 * onLine(t.rect) +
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
    const ok = tries.find((t) =>
      t.rect.x >= 4 && t.rect.y >= 4 && t.rect.x + t.rect.w <= W - 4 && t.rect.y + t.rect.h <= H - 4 && inGlobe(t.rect) &&
      !taken.some((b) => hit(t.rect, b, 4)) &&
      !fixed.some((b) => hit(t.rect, b, 6)) &&
      !onDot(n, t.rect) && !onLine(t.rect),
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
 * any length); returns each one's spot on an ellipse (rx, ry) round C. Pure, so the ring is the same every time.
 * Six or fewer spread almost evenly (slice 1 critic: Existentialism's four bunched low).
 */
/** More neighbours than this and the pull-in ring uses three radii instead of two. */
const HUB = 14;

export function pullRing(dirs: { id: string; dx: number; dy: number }[], C: [number, number], rx: number, ry: number): Record<string, { x: number; y: number; out: [number, number] }> {
  const n = dirs.length;
  if (!n) return {};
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
  // two neighbours a ring apart when crowded: every other one a little further out
  const out: Record<string, { x: number; y: number; out: [number, number] }> = {};
  // a hub (more than HUB neighbours: music's jazz, hip-hop, house and disco have 16–18 at 69 genres) steps through three
  // radii, so names side by side sit a ring apart (T107)
  const steps = n > HUB ? [1, 1.15, 1.3] : n > 10 ? [1, 1.17] : [1];
  a.forEach((p, i) => {
    const k = steps[i % steps.length];
    const c = Math.cos(p.t), s = Math.sin(p.t);
    out[p.id] = { x: C[0] + rx * k * c, y: C[1] + ry * k * s, out: [c, s] };
  });
  return out;
}
