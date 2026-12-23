// The song just heard, kept in this page's memory (L344, owner 23 Dec, revising L143 / L161 / L166):
// the one full listen (lib/map/listen.ts) records its own capture here in stereo, so the Lab plays,
// loops and builds from it with no Deck window, no second share and no second play. One song at a
// time. Rights: memory only. It goes when the page closes or reloads, or when another song opens;
// it is never written to disk, saved, exported, uploaded or sent. Private use only: revisit before
// any public release. No DOM, unit tested (heard.test.ts).
import type { Separator } from "./separator-client";

export const HEARD_RATE = 44100; // what the splitter works at
// shortcut: a song over 15 minutes isn't kept (~20 MB a minute) and plays through the Deck as before; stream it from Int16 if long mixes matter.
export const HEARD_MAX_S = 15 * 60;

/** htdemucs's window, with 1 s of context each side of what is kept, and a 30 ms join. */
const WINDOW = 343980, GUARD = HEARD_RATE;
export const TILE = WINDOW - 2 * GUARD;
export const TILE_FADE = Math.round(0.03 * HEARD_RATE);
export const TILE_STEP = TILE - TILE_FADE;
/** Separated pieces kept ready (~8 MB and 5.8 s each), so going back a little is instant. */
const KEEP_TILES = 8;
/** Quieter than this isn't sent to the splitter: it stays silence (as live.ts does). */
const SILENT_RMS = Math.pow(10, -70 / 20);

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const bessel = (x: number) => { let s = 1, t = 1; for (let k = 1; k < 40; k++) { t *= (x / (2 * k)) ** 2; s += t; } return s; };

/** Streaming windowed-sinc resampler: output sample m sits exactly at m / outRate (no delay). */
export class Resampler {
  private L: number;
  private M: number;
  private H: number;
  private table: Float32Array[];
  private hist: Float32Array;
  private histAt: number; // input index of hist[0]
  private m = 0;
  private fed = 0;

  constructor(inRate: number, outRate = HEARD_RATE) {
    const g = gcd(inRate, outRate), down = Math.max(1, inRate / outRate);
    this.L = outRate / g;
    this.M = inRate / g;
    this.H = Math.ceil(24 * down);
    const fc = inRate === outRate ? 1 : 0.96 / down, H = this.H, i0 = bessel(9);
    this.table = Array.from({ length: this.L }, (_, p) => {
      const h = new Float32Array(2 * H);
      let sum = 0;
      for (let j = 0; j < 2 * H; j++) {
        const x = j - H + 1 - p / this.L, u = x / H;
        const w = Math.abs(u) >= 1 ? 0 : bessel(9 * Math.sqrt(1 - u * u)) / i0;
        h[j] = (x === 0 ? fc : Math.sin(Math.PI * fc * x) / (Math.PI * x)) * w;
        sum += h[j];
      }
      for (let j = 0; j < 2 * H; j++) h[j] /= sum;
      return h;
    });
    this.hist = new Float32Array(H - 1); // silence before the first sample
    this.histAt = -(H - 1);
  }

  push(x: Float32Array): Float32Array {
    const buf = new Float32Array(this.hist.length + x.length);
    buf.set(this.hist);
    buf.set(x, this.hist.length);
    this.fed += x.length;
    const out: number[] = [], { L, M, H } = this;
    for (;;) {
      const at = Math.floor((this.m * M) / L);
      if (at + H >= this.fed) break;
      const h = this.table[(this.m * M) % L], from = at - H + 1 - this.histAt;
      let y = 0;
      for (let j = 0; j < 2 * H; j++) y += buf[from + j] * h[j];
      out.push(y);
      this.m++;
    }
    const keep = Math.max(0, Math.floor((this.m * M) / L) - H + 1 - this.histAt);
    this.hist = buf.slice(keep);
    this.histAt += keep;
    return Float32Array.from(out);
  }

  /** The last few samples, once the input has ended. */
  flush() { return this.push(new Float32Array(this.H)); }
}

/** Collects the listen's blocks (capture time) and lays them out on track time at the end. */
export class HeardRecorder {
  private rs: [Resampler, Resampler];
  private chunks: { at: number; l: Float32Array; r: Float32Array }[] = [];
  private got = 0;

  constructor(rate: number) { this.rs = [new Resampler(rate), new Resampler(rate)]; }

  push(l: Float32Array, r: Float32Array) { this.add(this.rs[0].push(l), this.rs[1].push(r)); }

  private add(l: Float32Array, r: Float32Array) {
    if (!l.length) return;
    this.chunks.push({ at: this.got, l, r });
    this.got += l.length;
  }

  /** `segs`: capture time → track time, the same ones the map's bars were laid out with. */
  finish(segs: { from: number; offset: number }[], durationSec: number): HeardSong {
    this.add(this.rs[0].flush(), this.rs[1].flush());
    const n = Math.max(1, Math.round(durationSec * HEARD_RATE));
    const L = new Float32Array(n), R = new Float32Array(n);
    const cuts = segs.map((s, i) => ({ from: i ? Math.round(s.from * HEARD_RATE) : 0, to: i + 1 < segs.length ? Math.round(segs[i + 1].from * HEARD_RATE) : Infinity, shift: Math.round(s.offset * HEARD_RATE) }));
    for (const c of this.chunks) {
      for (const s of cuts) {
        const a = Math.max(c.at, s.from, -s.shift), b = Math.min(c.at + c.l.length, s.to, n - s.shift);
        if (b <= a) continue;
        L.set(c.l.subarray(a - c.at, b - c.at), a + s.shift);
        R.set(c.r.subarray(a - c.at, b - c.at), a + s.shift);
      }
      c.l.fill(0); c.r.fill(0);
    }
    this.chunks = [];
    return new HeardSong(L, R);
  }

  drop() { this.chunks.forEach((c) => { c.l.fill(0); c.r.fill(0); }); this.chunks = []; }
}

/** The tile (separated piece) a track sample falls in. */
export const tileOf = (sample: number) => Math.max(0, Math.floor(sample / TILE_STEP));

export class HeardSong {
  private tiles = new Map<number, Float32Array[]>(); // oldest use first
  private pending = new Map<number, Promise<Float32Array[]>>();
  private gone = false;
  private ms = 0;
  private runs = 0;

  constructor(private left: Float32Array, private right: Float32Array) {}

  get frames() { return this.left.length; }
  get dropped() { return this.gone; }
  /** How long one piece takes to split here (ms), measured; a guess before the first. */
  get tileMs() { return this.runs ? this.ms / this.runs : 1500; }
  has(k: number) { return this.tiles.has(k); }

  /**
   * Piece k, separated: 8 channels (drums, bass, other, vocals in stereo) of TILE samples from track
   * sample k × TILE_STEP, unfaded. Read it, never change it.
   */
  async tile(k: number, sep: Separator): Promise<Float32Array[]> {
    const held = this.tiles.get(k);
    if (held) { this.tiles.delete(k); this.tiles.set(k, held); return held; }
    const wait = this.pending.get(k);
    if (wait) return wait;
    const run = this.split(k, sep).finally(() => { this.pending.delete(k); });
    this.pending.set(k, run);
    return run;
  }

  private async split(k: number, sep: Separator): Promise<Float32Array[]> {
    const start = k * TILE_STEP;
    await sep.loaded;
    if (this.gone) throw new Error("This song is no longer in memory.");
    const L = new Float32Array(WINDOW), R = new Float32Array(WINDOW);
    let e = 0;
    for (let i = 0; i < WINDOW; i++) {
      const j = start - GUARD + i;
      if (j < 0 || j >= this.left.length) continue;
      L[i] = this.left[j]; R[i] = this.right[j];
      if (i >= GUARD && i < GUARD + TILE) e += L[i] * L[i] + R[i] * R[i];
    }
    let parts: Float32Array[];
    if (Math.sqrt(e / (2 * TILE)) < SILENT_RMS) parts = Array.from({ length: 8 }, () => new Float32Array(TILE));
    else {
      const t0 = performance.now();
      parts = (await sep.separate(L, R, GUARD, TILE)).parts;
      this.ms += performance.now() - t0; this.runs++;
    }
    if (this.gone) { parts.forEach((a) => a.fill(0)); throw new Error("This song is no longer in memory."); }
    this.tiles.set(k, parts);
    while (this.tiles.size > KEEP_TILES) {
      const [old] = this.tiles.keys();
      this.tiles.delete(old); // not zeroed: a loop being filled may still be reading it
    }
    return parts;
  }

  drop() {
    this.gone = true;
    this.left.fill(0); this.right.fill(0);
    this.left = new Float32Array(0); this.right = new Float32Array(0);
    this.tiles.forEach((t) => t.forEach((a) => a.fill(0)));
    this.tiles.clear();
  }
}

// ── The one song in memory ───────────────────────────────────────────────────────────────────────

let kept: { ids: string[]; song: HeardSong } | null = null;

/** Keeps this song (known by any of `ids`) and lets go of the one before. */
export function keepHeard(ids: string[], song: HeardSong) {
  if (kept && kept.song !== song) kept.song.drop();
  kept = { ids, song };
}
export const heardFor = (...ids: (string | null | undefined)[]): HeardSong | null => (kept && ids.some((i) => i && kept!.ids.includes(i)) ? kept.song : null);
/** Another song opened: the one in memory goes unless it is this one. */
export function dropHeardUnless(...ids: (string | null | undefined)[]) {
  if (kept && !heardFor(...ids)) { kept.song.drop(); kept = null; }
}
