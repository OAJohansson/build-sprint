// Make for drums (Phase 5, P3, P6–P8, L215, L216, L225): from the drum reader's three rows to what
// Make plays, measures and saves. Pure TS, run in Make's worker (jobs.ts) and in the unit tests.
// Only numbers come out of the original (C2): the hits, each row's level and hit shape, and a
// step-by-step report for the closeness score; the audio itself is read and dropped.
//
// - Rows: each hit's step, its offset in 16ths (swing kept) and velocity; a row of a few faint
//   hits on a mostly empty row is "doubtful" (bleed, L225): off in Mine until "Play anyway".
// - Suggest (P6): analysis by synthesis, like the bass's. The original row's hits are measured where
//   no other row's hit sits near them (band energy in 17 bands × 4 slices of the hit, plus the
//   kick's note and the hats' width); one hit is rendered per candidate knob setting and measured
//   the same way; a coordinate search keeps the closest. Gold ticks only: it never turns a knob.
// - Closeness (P8, 0–100): per row band, how the energy moves step by step (envelope) and where it
//   jumps (onsets), plus the overall band balance.
// - Save (P9): a row folded to its 1-, 2- or 4-bar repeat for the library.
import { band, correlation, stepEnergy } from "./closeness";
import { dB, fft, hann, toMono } from "./dsp";
import { hasKitSample } from "./kit-samples";
import { altStep, DRUM_PRESETS, DRUM_ROWS, ROW_PRESETS, SYNTH_TO_KIT_ROW, clampDrumMacros, isDrumPreset, kickHz, knobsOf, makeRowOf, renderDrumHits, type DrumKnobId, type DrumMacros, type DrumRow, type DrumSoundId } from "./drum-synth";
import { P7_ROWS, p7Sounds, type P7Row } from "./kit-p7";
import { GATE, type DrumReading } from "./drums-read";
import type { HatFeature } from "./hats-split";
import { secondsPer16th, type MakeNote } from "./render";
import { heardDistance, hitLevels } from "./built-hit";
import { isBuiltId } from "./built-ids";

// ── Rows ────────────────────────────────────────────────────────────────────────────────────────

/** One hit as Make plays it: `t` seconds after the loop's start, `off` in 16ths, `db` vs the loop's biggest hit. */
export type RowHit = { step: number; off: number; vel: number; t: number; db: number | null; faint: boolean };
/** `why`: the full reason a row is off (Mentor, tooltip); `note`: the one short line shown in the row (U2). */
export type DrumRowRead = { hits: RowHit[]; doubtful: boolean; why: string | null; note?: string | null };
/**
 * Phase 7 slice 2 (R3, L268): Make's six rows are the kit's (kick, clap, hat, ohat, perc, ride). The
 * reader's Kick and Claps go to their rows, its hats to Closed hat or Open hat (hats-split.ts);
 * Shaker / percussion and Ride start empty, filled by ear. `hats`: each reader hat hit's open-vs-closed
 * measure (for the graders, W5); `openRead`: whether Open hat was read (false: it starts empty, L272).
 */
export type MakeRow = P7Row;
export const MAKE_ROWS: MakeRow[] = P7_ROWS;
/** Rows Six AM reads from the loop, and the rows that start empty for the owner to fill by ear (L268). */
export const EAR_ROWS: MakeRow[] = ["perc", "ride"];
/**
 * L268, L272: Make reads Open hat from the loop. The PM flips this to false if the open-hat reader
 * fails its real-loop grade (W5): Open hat then starts empty, below the line, like Shaker and Ride.
 * L287: W5 failed on real loops (open read open 44 %, closed read open 31 %), so it is off.
 */
export const READ_OPEN_HATS = false;
export type DrumsReading = { rows: Record<MakeRow, DrumRowRead>; steps: number; bars: number; gridMs: number; swingMs: number; hats?: HatFeature[]; openRead?: boolean };

const BLEED_FROM: Record<DrumRow, string> = { kick: "the bass", clap: "the chords", hats: "another part" };
/** A hit this close (dB) above its row's gate counts as faint. */
// shortcut: "doubtful" = every hit within 8 dB of the row's gate (GATE.db, tuned on the spike's bench) on a row of at most one hit per 2 bars or of 8+ hits, or a row with no repeating pattern; re-tune on more real breakdowns and builds.
export const FAINT_DB = 8;

/** A row needs this many hits before its pattern is judged, and this share of them on a repeat. */
// shortcut: REPEAT_MIN and MIN_IRREGULAR picked on the fixture and bench: real rows read 0.96–1.00, the fixture's noise build 0.44, a thin margin; re-check on real builds.
export const MIN_IRREGULAR = 8, REPEAT_MIN = 0.5;

/**
 * The share of a row's hits that repeat: the best over 1-, 2- and 4-bar repeats, counting the hits
 * on a position that plays in at least half of the repeats (and at least 2 of them).
 */
export function repeatShare(hits: Pick<RowHit, "step">[], steps: number): number {
  if (!hits.length) return 1;
  const on = new Set(hits.map((h) => h.step));
  let best = 0;
  for (const P of [16, 32, 64]) {
    const reps = Math.floor(steps / P);
    if (reps < 2) continue;
    let kept = 0;
    for (let p = 0; p < P; p++) {
      let n = 0;
      for (let k = 0; k < reps; k++) if (on.has(k * P + p)) n++;
      if (n >= Math.max(2, reps / 2)) kept += n;
    }
    best = Math.max(best, kept / hits.length);
  }
  return best;
}

const EMPTY_ROW = (): DrumRowRead => ({ hits: [], doubtful: false, why: null, note: null });

/** The reader's rows as Make plays them, with the doubtful rows marked (L225, D-F6): its hats all on Closed hat until splitOpenHats. */
export function drumsFromReading(r: DrumReading, bpm: number): DrumsReading {
  const sps = secondsPer16th(bpm), bars = Math.max(1, Math.round(r.steps / 16));
  const rows = { ohat: EMPTY_ROW(), perc: EMPTY_ROW(), ride: EMPTY_ROW() } as Record<MakeRow, DrumRowRead>;
  DRUM_ROWS.forEach((row, k) => {
    const hits = r.rows[row].map((h) => {
      const db = h.db ?? null;
      return { step: h.step, off: Math.round((h.offsetMs / 1000 / sps) * 1000) / 1000, vel: h.vel, t: Math.round((r.gridMs / 1000 + h.step * sps + h.offsetMs / 1000) * 100000) / 100000, db, faint: db !== null && db < GATE.db[k] + FAINT_DB };
    });
    // L225: a few faint hits on a mostly empty row, or (spike weak spot 3) a whole row of faint hits:
    // the bass or chords bleeding into an empty kick or clap row in a breakdown.
    const sparse = hits.length > 0 && (hits.length <= Math.max(1, Math.floor(bars / 2)) || hits.length >= MIN_IRREGULAR) && hits.every((h) => h.faint);
    // D-F6: a rising noise wash (a build) reads as many hits on no repeating pattern; real drums repeat.
    const irregular = !sparse && hits.length >= MIN_IRREGULAR && r.steps >= 32 && repeatShare(hits, r.steps) < REPEAT_MIN;
    rows[SYNTH_TO_KIT_ROW[row]] = {
      hits, doubtful: sparse || irregular,
      why: sparse ? `${hits.length} faint mark${hits.length === 1 ? "" : "s"}, probably ${BLEED_FROM[row]} bleeding through: off in Mine`
        : irregular ? `${hits.length} marks on no repeating pattern, probably a noise build or ${BLEED_FROM[row]} bleeding through: off in Mine` : null,
      note: sparse ? `Probably ${BLEED_FROM[row]} bleeding through` : irregular ? "No repeating beat: probably a noise build" : null,
    };
  });
  return { rows, steps: r.steps, bars, gridMs: r.gridMs, swingMs: r.swingMs };
}

/**
 * L268: the Closed hat row's hits that ring open move to Open hat (each hit's measure from
 * classifyHats, in the same order as the row's hits). With `read` off (the reader failed its
 * real-loop grade, L272) Open hat starts empty and every hat stays on Closed hat.
 */
export function splitOpenHats(d: DrumsReading, features: HatFeature[], read = true): DrumsReading {
  const hat = d.rows.hat;
  if (!read || !hat.hits.length) return { ...d, hats: features, openRead: read };
  const open = hat.hits.filter((_, i) => features[i]?.open), closed = hat.hits.filter((_, i) => !features[i]?.open);
  return {
    ...d, hats: features, openRead: true,
    rows: { ...d.rows, hat: { ...hat, hits: closed }, ohat: open.length ? { hits: open, doubtful: hat.doubtful, why: hat.why, note: hat.note } : EMPTY_ROW() },
  };
}

// ── Measuring one row's hits (Suggest's target) ─────────────────────────────────────────────────

const EDGES = [30, 60, 90, 130, 180, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600, 8000, 11000, 16000];
const NB = EDGES.length - 1;
/** Slices of a hit (s after its start): the attack, its body, its ring, its tail. */
const SLICES: [number, number][] = [[0, 0.01], [0.01, 0.035], [0.035, 0.09], [0.09, 0.25]];
/** Each row's own band (Hz), for its level and the closeness envelopes (drums-read's ROW_BANDS). */
export const ROW_BAND: Record<MakeRow, [number, number]> = { kick: [30, 180], clap: [700, 5600], hat: [5600, 16000], ohat: [5600, 16000], perc: [2000, 12000], ride: [3000, 16000] };
/** The closeness report's three bands (Phase 5: kick, clap, hats), kept so the score reads as before. */
const REPORT_BANDS: [number, number][] = [[30, 180], [700, 5600], [5600, 16000]];
/** Rows measured for width (the hats' side level) and for a note (the kick's). */
const WIDE = (row: MakeRow) => row !== "kick" && row !== "clap";

/** Where each row's shape is measured from (Hz): a clap and hats often sit on a kick's tail (a clap
 *  on the beat in four-on-the-floor), so the kick's range would swamp their shape. */
export const SHAPE_FROM: Record<MakeRow, number> = { kick: 0, clap: 600, hat: 2000, ohat: 2000, perc: 2000, ride: 2000 };

/** Band energies (dB re their sum) of each slice of a hit at sample `a`, slices cut at `end` s,
 *  over the bands from `fromHz` up. */
function hitShape(x: Float32Array, a: number, end: number, rate: number, fromHz = 0): number[] {
  const out: number[] = [];
  for (const [s0, s1] of SLICES) {
    const from = a + Math.round(s0 * rate), to = a + Math.round(Math.min(s1, end) * rate);
    const e = new Array(NB).fill(0);
    if (s0 < end && to > from) {
      let n = 512; while (n < to - from) n <<= 1;
      const re = new Float64Array(n), im = new Float64Array(n), w = to - from, win = hann(w);
      for (let i = 0; i < w; i++) { const j = from + i; re[i] = j >= 0 && j < x.length ? x[j] * win[i] : 0; }
      fft(re, im);
      for (let k = 1; k <= n / 2; k++) {
        const f = (k * rate) / n;
        if (f < EDGES[0] || f >= EDGES[NB]) continue;
        let b = 0; while (b < NB - 1 && f >= EDGES[b + 1]) b++;
        e[b] += re[k] * re[k] + im[k] * im[k];
      }
    }
    out.push(...e.filter((_, b) => EDGES[b] >= fromHz));
  }
  const tot = out.reduce((s, v) => s + v, 0);
  return out.map((v) => Math.max(-60, Math.round(dB(v / (tot || 1)) * 10) / 10));
}

/** The kick's note: zero-crossing pitch of the low band 30–90 ms after the hit (null when unclear). */
function lowHz(low: Float32Array, a: number, end: number, rate: number): number | null {
  const s = a + Math.round(0.03 * rate), e = a + Math.round(Math.min(0.09, end) * rate);
  const ups: number[] = [];
  for (let i = Math.max(1, s); i < Math.min(e, low.length); i++) if (low[i - 1] < 0 && low[i] >= 0) ups.push(i);
  return ups.length >= 2 ? rate / ((ups[ups.length - 1] - ups[0]) / (ups.length - 1)) : null;
}

/** Side against mid (dB) over a hit's first `end` s: how wide it is. */
function sideDb(L: Float32Array, R: Float32Array, a: number, end: number, rate: number): number {
  let m = 0, s = 0;
  for (let i = a; i < Math.min(L.length, a + Math.round(end * rate)); i++) { const x = (L[i] + R[i]) / 2, y = (L[i] - R[i]) / 2; m += x * x; s += y * y; }
  return Math.max(-40, dB(s / (m || 1e-20)));
}

const median = (xs: number[]) => { const v = xs.filter(Number.isFinite).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : NaN; };

/** What Suggest aims at for one row: the median hit shape, its note (kick), width (hats) and the row's level. */
/** `heard`: the hit as the ear weighs it (built-hit.ts), once its sound has been built; it then replaces `shape` as the measure (OR8-10). */
export type RowTarget = { heard?: { levels: number[][]; ms: number }; shape: number[]; endS: number; hz: number | null; side: number | null; levelDb: number; n: number };

/** Each hit's level: RMS (dB) of the row's band over its first 50 ms, median over hits. */
function rowLevel(bandX: Float32Array, starts: number[], rate: number): number {
  const w = Math.round(0.05 * rate);
  return median(starts.map((a) => { let e = 0; for (let i = Math.max(0, a); i < Math.min(bandX.length, a + w); i++) e += bandX[i] * bandX[i]; return dB(e / w); }));
}

/** At most this many hits are measured per row (the clearest: no other row's hit near). */
const MAX_HITS = 12;

/** Suggest's targets and each row's level, measured on the looped drum part (numbers only). */
export function measureRows(left: Float32Array, right: Float32Array, rate: number, d: DrumsReading): Record<MakeRow, RowTarget | null> {
  const mono = toMono(left, right);
  const all = MAKE_ROWS.flatMap((row) => d.rows[row].hits.map((h) => ({ row, t: h.t })));
  const out = {} as Record<MakeRow, RowTarget | null>;
  const low = band(mono, rate, 30, 150);
  for (const row of MAKE_ROWS) {
    const hits = d.rows[row].hits;
    if (!hits.length) { out[row] = null; continue; }
    // How long a hit has before the next one of its row (the window every measure uses).
    const gaps = hits.map((h, i) => (hits[i + 1]?.t ?? h.t + 1) - h.t);
    const endS = Math.min(0.25, Math.max(0.04, median(gaps)));
    const clear = hits.filter((h) => all.every((o) => o.row === row || o.t < h.t - 0.03 || o.t > h.t + Math.min(endS, 0.09)));
    const pool = clear.length >= 3 ? clear : hits, every = Math.max(1, Math.ceil(pool.length / MAX_HITS));
    const use = pool.filter((_, i) => i % every === 0).slice(0, MAX_HITS);
    const starts = use.map((h) => Math.round(h.t * rate));
    const shapes = starts.map((a) => hitShape(mono, a, endS, rate, SHAPE_FROM[row]));
    const shape = shapes[0].map((_, i) => median(shapes.map((s) => s[i])));
    const levelDb = rowLevel(band(mono, rate, ...ROW_BAND[row]), hits.map((h) => Math.round(h.t * rate)), rate);
    out[row] = {
      shape, endS, n: use.length, levelDb: Math.round(levelDb * 10) / 10,
      hz: row === "kick" ? (median(starts.map((a) => lowHz(low, a, endS, rate) ?? NaN)) || null) : null,
      side: WIDE(row) ? median(starts.map((a) => sideDb(left, right, a, endS, rate))) : null,
    };
  }
  return out;
}

/** How far a measured hit is from the target (lower = closer): band shape in dB, the kick's note, the hats' width. */
export function rowDistance(t: RowTarget, shape: number[], hz: number | null, side: number | null, levels?: number[][] | null): number {
  if (t.heard && levels) {
    let d = heardDistance(t.heard.levels, levels, t.heard.ms);
    if (t.hz && hz) d += 0.6 * Math.min(12, Math.abs(12 * Math.log2(hz / t.hz)));
    return d;
  }
  let s = 0, w = 0;
  for (let i = 0; i < t.shape.length; i++) {
    const wi = Math.pow(10, t.shape[i] / 10) + 0.002;
    s += wi * Math.min(30, Math.abs(shape[i] - t.shape[i]));
    w += wi;
  }
  let d = s / w;
  if (t.hz && hz) d += 0.6 * Math.min(12, Math.abs(12 * Math.log2(hz / t.hz)));
  if (t.side !== null && side !== null) d += 0.08 * Math.min(30, Math.abs(side - t.side));
  return d;
}

/** The whole hit, at the rate the built sounds are measured at. */
const long = (preset: DrumSoundId, m: DrumMacros, ms: number): [Float32Array, Float32Array] => { const r = renderDrumHits(preset, m, [{ t: 0, vel: 1 }], { lenS: Math.min(0.64, ms / 1000 + 0.02), rate: 44100, wrap: false }); return [r.left, r.right]; };

/** One hit of a candidate sound, measured as the original's hits are. */
export function measureCandidate(preset: DrumSoundId, m: DrumMacros, t: RowTarget, rate = 44100) {
  const r = renderDrumHits(preset, m, [{ t: 0, vel: 1 }, { t: t.endS, vel: 0 }], { lenS: t.endS + 0.01, rate, wrap: false });
  const mono = toMono(r.left, r.right), row = makeRowOf(preset);
  return {
    shape: hitShape(mono, 0, t.endS, rate, SHAPE_FROM[row]),
    hz: row === "kick" ? lowHz(band(mono, rate, 30, 150), 0, t.endS, rate) : null,
    side: WIDE(row) ? sideDb(r.left, r.right, 0, t.endS, rate) : null,
    levels: t.heard ? hitLevels(toMono(...long(preset, m, t.heard.ms))) : null,
  };
}

/** How far apart a row's hit can sound before its score reaches ~37 (the distance's scale). */
export const ROW_SCORE_SCALE = 8;
/** On the heard measure 2 (a good built sound) reads about 80, 7 (the best library sound, usually) about 45. */
export const HEARD_SCALE = 9;
export const scoreOf = (distance: number, heard: boolean) => Math.round(100 * Math.exp(-distance / (heard ? HEARD_SCALE : ROW_SCORE_SCALE)));
/**
 * U1 (user test 12 Nov, L233): one row's closeness, 0–100: how close one hit of Mine's row measures
 * to the original row's hits, on the same measure Suggest minimises (band shape over the hit, the
 * kick's note, the hats' width; clap and hats in their own bands), so following that row's gold
 * ticks raises it. The pattern and the level are copied, so they aren't in it.
 */
export function rowCloseness(t: RowTarget, preset: DrumSoundId, m: DrumMacros, rate = 44100): { score: number; distance: number } {
  const c = measureCandidate(preset, m, t, rate);
  const distance = rowDistance(t, c.shape, c.hz, c.side, c.levels);
  return { score: scoreOf(distance, !!t.heard), distance: Math.round(distance * 100) / 100 };
}

export type DrumSuggestion = { macros: DrumMacros; distance: number; presetDistance: number; renders: number };
/** The pull towards the preset's own settings (per knob, per full-range move squared). */
export const DRUM_PRIOR = 2;

/**
 * Knob values for `preset` whose hit measures closest to the row's target ("Suggest for kick"):
 * a coarse sweep of each knob, then a finer one round the best, from the preset's own (or `start`).
 */
export function suggestDrum(t: RowTarget, preset: DrumSoundId, o: { start?: DrumMacros; rate?: number } = {}): DrumSuggestion {
  const ids = knobsOf(preset), home = clampDrumMacros(preset, undefined);
  let renders = 0;
  const dist = (m: DrumMacros) => { renders++; const c = measureCandidate(preset, m, t, o.rate); return rowDistance(t, c.shape, c.hz, c.side, c.levels); };
  const prior = (m: DrumMacros) => DRUM_PRIOR * ids.reduce((a, id) => a + ((m[id] ?? 0) - (home[id] ?? 0)) ** 2, 0);
  const presetDistance = dist(home);
  // A built sound was fitted to the song already: its own settings are its best.
  if (isBuiltId(preset)) return { macros: home, distance: presetDistance, presetDistance, renders };
  let best = clampDrumMacros(preset, { ...home, ...o.start });
  let bestCost = (o.start ? dist(best) : presetDistance) + prior(best);
  // The kick's note first (a sampled sound's Pitch): it is what the ear hears most, and the shape is measured on that note.
  const first = ids.includes("tune") ? "tune" : ids.includes("pitch") ? "pitch" : null;
  const order: DrumKnobId[] = first ? [first, ...ids.filter((x) => x !== first)] : ids;
  for (const grid of [[0, 0.2, 0.4, 0.6, 0.8, 1], [-0.1, -0.05, 0.05, 0.1]]) {
    for (const id of order) {
      const base = best[id] ?? 0;
      for (const g of grid) {
        const v = grid.length === 6 ? g : Math.min(1, Math.max(0, base + g));
        if (Math.abs(v - (best[id] ?? 0)) < 1e-6) continue;
        const cand = { ...best, [id]: v };
        const c = dist(cand) + prior(cand);
        if (c < bestCost) { best = cand; bestCost = c; }
      }
    }
  }
  const out: DrumMacros = {};
  for (const id of ids) out[id] = Math.round((best[id] ?? 0) * 100) / 100;
  return { macros: out, distance: dist(out), presetDistance, renders };
}

/**
 * N2 (drums re-check): another preset of the row is clearly closer when its best is 25 % and ≥ 1.0
 * nearer. Phase 7 slice 2 (critic: the tip named 808 rusty on one load and 909 round on the next):
 * and only when it is also 10 % nearer than the runner-up, so a near tie between two sounds (which
 * the loop's small differences from load to load can flip) names neither.
 */
export const CLOSER = { share: 0.75, abs: 1, lead: 0.9 };
/** The 20 starting sounds Suggest searches for a Make row (L272). */
export const rowCandidates = (row: MakeRow): DrumSoundId[] => p7Sounds(row).map((x) => x.id as DrumSoundId);
/** How many of the row's sounds get a full knob search after the quick pass at their home settings. */
export const SEARCH_TOP = 3;

/**
 * Suggest across the row's starting sounds (L272): the open sound's ticks, plus the row's 20 sounds,
 * each measured once as it starts and the closest few searched in full, and the one clearly closer
 * if any (the clap that stays at 22 on its ticks while another reaches 36). Gold ticks only; the
 * sound isn't changed. A sound whose sample isn't loaded measures as silence and is never picked.
 */
export function suggestDrumRow(t: RowTarget, preset: DrumSoundId, o: { start?: DrumMacros; rate?: number; candidates?: DrumSoundId[] } = {}) {
  const own = suggestDrum(t, preset, o);
  // A saved synth sound (Phases 5–6) is also compared with its row's other synth presets, as before.
  const synth = isDrumPreset(preset) ? ROW_PRESETS[DRUM_PRESETS[preset].row] : [];
  const pool = [...new Set([...(o.candidates ?? rowCandidates(makeRowOf(preset))), ...synth])].filter((p) => p !== preset && (isDrumPreset(p) || hasKitSample(p)));
  let renders = own.renders;
  const quick = pool.map((p) => {
    renders++;
    const c = measureCandidate(p, clampDrumMacros(p, undefined), t, o.rate);
    return { p, d: rowDistance(t, c.shape, c.hz, c.side, c.levels) };
  }).filter((x) => Number.isFinite(x.d)).sort((a, b) => a.d - b.d).slice(0, SEARCH_TOP);
  const others = quick.map((x) => ({ preset: x.p, ...suggestDrum(t, x.p, { rate: o.rate }) }));
  renders += others.reduce((a, x) => a + x.renders, 0);
  const [best, second] = others.sort((a, b) => a.distance - b.distance);
  const clear = !second || best.distance <= second.distance * CLOSER.lead;
  const closer = best && clear && best.distance <= own.distance * CLOSER.share && own.distance - best.distance >= CLOSER.abs ? { preset: best.preset, macros: best.macros, distance: best.distance } : null;
  return { ...own, renders, closer };
}

/** The kick's note as the Mentor says it ("about 55 Hz"). */
export const tuneHz = (preset: DrumSoundId, m: DrumMacros) => Math.round(kickHz(preset, m.tune ?? 0.5));

// ── Closeness (P8) ──────────────────────────────────────────────────────────────────────────────

/** A drum loop measured for the closeness score: per row band, dB per 16th; and the band balance. */
export type DrumsReport = { steps: number[][]; spectrum: number[] };

export function drumsReport(left: Float32Array, right: Float32Array, rate: number, bpm: number): DrumsReport {
  const mono = toMono(left, right);
  const steps = REPORT_BANDS.map(([lo, hi]) => stepEnergy(band(mono, rate, lo, hi), rate, bpm));
  // Band balance over the whole loop: power per band from 4096-point frames every ~93 ms.
  const n = 4096, e = new Array(NB).fill(0), w = hann(n), re = new Float64Array(n), im = new Float64Array(n);
  for (let a = 0; a + n <= mono.length; a += n) {
    for (let i = 0; i < n; i++) { re[i] = mono[a + i] * w[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 1; k <= n / 2; k++) {
      const f = (k * rate) / n;
      if (f < EDGES[0] || f >= EDGES[NB]) continue;
      let b = 0; while (b < NB - 1 && f >= EDGES[b + 1]) b++;
      e[b] += re[k] * re[k] + im[k] * im[k];
    }
  }
  const tot = e.reduce((s, v) => s + v, 0);
  return { steps, spectrum: e.map((v) => Math.max(-60, Math.round(dB(v / (tot || 1)) * 10) / 10)) };
}

export type DrumsCloseness = { score: number; envelope: number[]; onsets: number[]; bandRmsDb: number };

/**
 * One drums closeness score, 0–100: 40 % how each row band's energy moves step by step (correlation
 * of the dB curves, floored 40 dB under the top), 30 % where it jumps (correlation of the step-to-step
 * rises: the onsets), both weighted by the original's energy in each band, and 30 % the band balance
 * (RMS of the per-band dB differences, weighted by where the original has energy; 0 dB → 1, 6 dB → 0.37).
 */
export function drumsCloseness(orig: DrumsReport, mine: DrumsReport): DrumsCloseness {
  const floor = (xs: number[]) => { const top = Math.max(...xs); return xs.map((v) => Math.max(v, top - 40)); };
  const rise = (xs: number[]) => xs.map((v, i) => (i ? Math.max(0, v - xs[i - 1]) : 0));
  const envelope = orig.steps.map((o, b) => Math.round(correlation(floor(o), floor(mine.steps[b] ?? [])) * 100) / 100);
  const onsets = orig.steps.map((o, b) => Math.round(correlation(rise(floor(o)), rise(floor(mine.steps[b] ?? []))) * 100) / 100);
  const mean = (xs: number[]) => dB(xs.reduce((a, v) => a + 10 ** (v / 10), 0) / Math.max(1, xs.length));
  const lv = orig.steps.map(mean), tot = dB(lv.reduce((a, v) => a + 10 ** (v / 10), 0));
  const wB = lv.map((v) => 10 ** ((v - tot) / 10));
  const wsum = wB.reduce((a, b) => a + b, 0) || 1;
  const env = envelope.reduce((a, c, b) => a + Math.max(0, c) * wB[b], 0) / wsum;
  const ons = onsets.reduce((a, c, b) => a + Math.max(0, c) * wB[b], 0) / wsum;
  const wS = orig.spectrum.map((v) => 10 ** (v / 10) + 0.002);
  const bandRmsDb = Math.round(Math.sqrt(orig.spectrum.reduce((a, v, i) => a + wS[i] * Math.min(30, Math.abs((mine.spectrum[i] ?? -60) - v)) ** 2, 0) / wS.reduce((a, b) => a + b, 0)) * 10) / 10;
  return { score: Math.round(100 * (0.4 * env + 0.3 * ons + 0.3 * Math.exp(-bandRmsDb / 6))), envelope, onsets, bandRmsDb };
}

// ── Mine over the loop ──────────────────────────────────────────────────────────────────────────

export type RowSound = { preset: DrumSoundId; macros: DrumMacros; on: boolean };

/** Which Make rows each split part holds. */
export const PART_ROWS: Record<"kick" | "claps" | "hats", MakeRow[]> = { kick: ["kick"], claps: ["clap"], hats: ["hat", "ohat", "perc", "ride"] };
/** Each split part of the original as numbers: how it's heard over the whole loop, its level (dB RMS), and the hits read in it. */
export type PartHeard = Record<"kick" | "claps" | "hats", { frames: Float32Array[]; levelDb: number; hits: Partial<Record<MakeRow, number>> }>;

/**
 * Mine's three rows over one pass of the loop (`steps` 16ths from the grid's step 0), each row at the
 * original row's level when there is one (each row's band, median over its hits), summed. The
 * caller turns it by the grid's phase so the hits land where the original's do.
 */
export function renderDrumsMine(d: DrumsReading, sounds: Record<MakeRow, RowSound>, levels: Record<MakeRow, number | null>, bpm: number, rate: number, parts?: PartHeard) {
  const sps = secondsPer16th(bpm), lenS = d.steps * sps;
  const n = Math.max(1, Math.round(lenS * rate));
  const left = new Float32Array(n), right = new Float32Array(n);
  const gains = {} as Record<MakeRow, number | null>, rows: Partial<Record<MakeRow, { left: Float32Array; right: Float32Array }>> = {};
  // shortcut: a row filled by ear (no original row to match) plays at its kit level (KIT_ROW_GAIN_DB), then the whole loop is matched to the original's loudness; measure the shaker or ride under the other rows if the owner finds them too loud or quiet.
  for (const row of MAKE_ROWS) {
    const s = sounds[row], hits = d.rows[row].hits;
    gains[row] = null;
    if (!s.on || !hits.length) continue;
    const times = hits.map((h) => ({ t: (h.step + h.off) * sps, vel: h.vel, alt: altStep(h.step) }));
    const r = renderDrumHits(s.preset, s.macros, times, { lenS, rate, wrap: true });
    let g = 1;
    const target = levels[row];
    if (target !== null && Number.isFinite(target)) {
      const mineDb = rowLevel(band(toMono(r.left, r.right), rate, ...ROW_BAND[row]), times.map((x) => Math.round(x.t * rate)), rate);
      if (Number.isFinite(mineDb)) { const d = Math.max(-24, Math.min(24, target - mineDb)); g = Math.pow(10, d / 20); gains[row] = Math.round(d * 10) / 10; }
    }
    for (let i = 0; i < n; i++) { r.left[i] *= g; r.right[i] *= g; }
    rows[row] = r;
  }
  // A hit's first 50 ms in its own band say little about how loud the whole of it is (MikeQ's hats came out 7 dB loud):
  // the rows of one split part are moved together to that part's own level, for as many hits as are played.
  if (parts) for (const [p, of] of Object.entries(PART_ROWS) as [keyof PartHeard, MakeRow[]][]) {
    const on = of.filter((r) => rows[r] && gains[r] !== null), was = on.reduce((a, r) => a + (parts[p].hits[r] ?? 0), 0), now = on.reduce((a, r) => a + d.rows[r].hits.length, 0);
    const all = of.reduce((a, r) => a + (parts[p].hits[r] ?? 0), 0);
    if (!on.length || !was || was < 0.5 * all) continue;
    let e = 0;
    for (let i = 0; i < n; i++) { let l = 0, r = 0; for (const x of on) { l += rows[x]!.left[i]; r += rows[x]!.right[i]; } e += l * l + r * r; }
    const move = Math.max(-10, Math.min(10, parts[p].levelDb + dB(now / all) - dB(e / (2 * n)))), g = Math.pow(10, move / 20);
    if (!Number.isFinite(move)) continue;
    for (const x of on) { const r = rows[x]!; for (let i = 0; i < n; i++) { r.left[i] *= g; r.right[i] *= g; } gains[x] = Math.round((gains[x]! + move) * 10) / 10; }
  }
  for (const r of Object.values(rows)) for (let i = 0; i < n; i++) { left[i] += r.left[i]; right[i] += r.right[i]; }
  return { left, right, rate, gains, rows };
}

// ── Saving a row (P9) ───────────────────────────────────────────────────────────────────────────

/** General MIDI drum notes per Make row, so a saved pattern reads like any drum pattern (closed and open hi-hat, maracas, ride). */
export const MAKE_MIDI: Record<MakeRow, number> = { kick: 36, clap: 39, hat: 42, ohat: 46, perc: 70, ride: 51 };
/** The repeats a saved drum row may keep (bars). */
export const DRUM_SAVE_BARS = [1, 2, 4, 8, 16] as const;
export type DrumSaveBars = (typeof DRUM_SAVE_BARS)[number];

/**
 * The repeat a saved row keeps (R4, W6: what plays is what is saved): the shortest of 1, 2, 4, 8 or
 * 16 bars that plays exactly the loop's hits on exactly their steps, each position's offset and
 * velocity the median over its repeats. A loop that no such repeat fits (an odd length, 3 or 6 bars)
 * folds as Phase 5 did: the 1-, 2- or 4-bar repeat that misses the fewest hits.
 */
export function foldRow(row: MakeRow, hits: Pick<RowHit, "step" | "off" | "vel">[], steps: number): { bars: DrumSaveBars; notes: MakeNote[] } {
  const by = new Map(hits.map((h) => [h.step, h]));
  const noteAt = (p: number, here: Pick<RowHit, "off" | "vel">[]): MakeNote => {
    const off = median(here.map((h) => h.off)), vel = median(here.map((h) => h.vel));
    return { step: p, midi: MAKE_MIDI[row], dur: 1, vel: Math.round(vel * 100) / 100, ...(Math.abs(off) >= 0.005 ? { off: Math.round(Math.max(-0.5, Math.min(0.5, off)) * 100) / 100 } : {}) };
  };
  const loopBars = Math.max(1, Math.round(steps / 16));
  for (const bars of DRUM_SAVE_BARS) {
    const P = bars * 16;
    if (P > steps) break;
    let exact = true;
    for (let s = P; s < steps && exact; s++) if (by.has(s) !== by.has(s % P)) exact = false;
    // A repeat longer than one bar must fit the loop a whole number of times (else its last pass is cut).
    if (!exact || (bars > 1 && loopBars % bars !== 0)) continue;
    const notes: MakeNote[] = [];
    for (let p = 0; p < P; p++) {
      const here = Array.from({ length: Math.ceil(steps / P) }, (_, r) => by.get(r * P + p)).filter(Boolean) as Pick<RowHit, "off" | "vel">[];
      if (here.length) notes.push(noteAt(p, here));
    }
    return { bars, notes };
  }
  // shortcut: an odd-length loop (3, 5, 6, 7 bars) saves the closest 1-, 2- or 4-bar repeat, not exactly what plays; save the whole loop once the library takes any length.
  const fold = (bars: 1 | 2 | 4) => {
    const P = bars * 16, reps = Math.max(1, Math.floor(steps / P));
    const notes: MakeNote[] = [];
    let err = 0;
    for (let p = 0; p < P; p++) {
      const here = Array.from({ length: reps }, (_, r) => by.get(r * P + p)).filter(Boolean) as Pick<RowHit, "off" | "vel">[];
      const keep = here.length * 2 >= reps && here.length > 0;
      err += keep ? reps - here.length : here.length;
      if (keep) notes.push(noteAt(p, here));
    }
    return { bars, notes, err };
  };
  const options = ([1, 2, 4] as const).filter((b) => b === 1 || steps >= b * 16).map(fold);
  const best = Math.min(...options.map((o) => o.err));
  const pick = options.find((o) => o.err <= best + Math.max(1, 0.03 * hits.length))!;
  return { bars: pick.bars, notes: pick.notes };
}
