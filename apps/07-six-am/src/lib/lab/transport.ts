// The Lab's transport (L155, L161): drives the Deck over its protocol and the live separation, and
// adds what a player needs on top of LiveParts: play / pause / seek with a real "catching up…"
// (muted until new audio plays, timing.ts), section loops replayed seamlessly from memory
// (loop-buffer.ts), chord estimates per 8 bars (chords.ts) and the model's download progress.
// No UI. Rights (L143, L161): live regions play once and are dropped; a loop's parts live in memory
// only while the loop is on (max 16 bars) and are zeroed when it ends, the loop changes or the
// transport stops; chords are kept as names only. Nothing is stored, exported or uploaded.
// L344: a song just heard in full plays from this page's memory instead (heard.ts): no Deck, no
// second share; its parts are separated piece by piece as they are needed.
import { BarLevels, type PartLevels } from "./activity";
import { ChordCells } from "./chords";
import { DeckRemote, type DeckState } from "./deck-protocol";
import { LiveError, LiveParts, type LiveStats, type Region } from "./live";
import { LoopBuffer } from "./loop-buffer";
import { bandShareDb, StereoMeter } from "@/lib/make/meter";
import { analyseLoop, band, closeness, stepEnergy, type Closeness, type LoopReport } from "@/lib/make/closeness";
import { drumsCloseness, drumsReport, type DrumsCloseness } from "@/lib/make/drums-make";
import { limitPeaks, lufs, rmsDb } from "@/lib/make/level";
import { RecentParts, faded } from "./recent";
import { HEARD_RATE, TILE, TILE_FADE, TILE_STEP, tileOf, type HeardSong } from "./heard";
import { Separator, type Parts } from "./separator-client";
import { DrumSplitter } from "./drumsplit-client";
import { AidsSplitter } from "./aids-client";
import { AID_PARTS, AIDS, PARTS_OF, sumErrorDb, type Aid, type AidPart } from "./aids";
import { DRUM_SUBS, LOW_CHECK, envelope, lowShare, relDb, unsureParts, type DrumSub, type SplitMethod, type Unsure } from "./drum-split";
import { setForeground } from "@/lib/own/foreground";
import { readPart, type OwnSource, type PartFile } from "@/lib/own/store";
import { gateResume, isCatching, loopFillEtaS, loopPositionMs, msToSamples, playTimeOf, runOffset } from "./timing";

/** Seconds of the track played before a loop's start while it fills, so the Deck's seek settles. */
const PRE_ROLL_MS = 1000;
/** Samples past a loop's end kept for the wrap crossfade (10 ms). */
const TAIL_S = 0.01;
const POLL_MS = 50;
/** htdemucs's window (separator.worker.ts WINDOW, 7.8 s at 44.1 kHz); not imported, as that module is the worker itself. */
const WINDOW = 343980;
const KEEP_MARKS = 600; // 60 s of Deck reports
/** How long a seek usually takes to bring new audio (measured ~5.8 s): the length played from
 *  recent parts while the Deck catches up behind it. */
const CATCH_S = 6.5;
/** A song you own plays from disk in 2 s pieces, read when less than 3 s is scheduled. */
const OWN_CHUNK_S = 2;
const OWN_AHEAD_S = 3;
/** A heard song (L344) is split this far ahead of what plays. */
const HEARD_AHEAD_S = 8;

export type ModelProgress = {
  /** Bytes so far and in all (0 when unknown); `downloading` false when it came from the cache. */
  loaded: number;
  total: number;
  downloading: boolean;
  /** Seconds left at the speed so far (null before there is a speed). */
  etaS: number | null;
  ready: boolean;
  error: string | null;
};

export type LoopState = {
  startMs: number; endMs: number; state: "filling" | "memory"; filled: number;
  /** While filling: seconds until it's in memory (estimate), and how many times a pass fell short. */
  etaS: number | null; laps: number;
  /** L344: fills from the song in memory, playing or not. */
  auto?: boolean;
};

/**
 * Drums apart (Phase 8 slice 1, H1): the looped drums part split into Kick, Claps & snares and Hats &
 * shakers (plus a rest that keeps the sum exact), in the background once the loop is in memory.
 */
/** Melody & FX listening aids (Phase 8 slice 2, H3): the looped "other" part sorted three ways. */
export type AidsState = {
  state: "splitting" | "ready" | "error";
  progress: number;
  /** Graders: each aid part's level against the "other" part (dB), each aid's sum error (dB, −120 = exact), ms from the loop in memory to ready, and the worker's own ms. */
  levelsDb: Record<AidPart, number> | null;
  sumDb: Record<Aid, number> | null;
  readyMs: number | null;
  ms: number | null;
  error: string | null;
};

export type DrumSplitState = {
  /** model: waiting for the drum model (first time: downloading it); splitting; ready; error. */
  state: "model" | "splitting" | "ready" | "error";
  /** "model" (MDX23C on WebGPU) or "bands" (rough, H8); null until the model has loaded or failed. */
  method: SplitMethod | null;
  /** Why the split is rough (no WebGPU, the model failed), in words; null otherwise. */
  why: string | null;
  /** The first download of the model: bytes so far and in all (null when cached or done). */
  download: { loaded: number; total: number } | null;
  /** 0–1 of the split done, and seconds left at the speed so far (null before there is a speed). */
  progress: number;
  etaS: number | null;
  /** H5: per part, why it is unsure (null = sure); null until ready. */
  unsure: Record<DrumSub, Unsure | null> | null;
  /** Graders (E5, E6): ms from the loop in memory to the parts playing; the rest's and each part's level against the drums part (dB). */
  readyMs: number | null;
  splitMs: number | null;
  restDb: number | null;
  levelsDb: Record<DrumSub, number> | null;
  /** H5's spectral check per part (share of energy below its check frequency). */
  lowShares: Partial<Record<DrumSub, number>> | null;
  error: string | null;
};

export type TransportState = {
  /** A Deck window for this track has reported in the last 2 s. */
  deckOpen: boolean;
  /** idle → listening (sharing, model loading) → ready; stopped after Chrome's "Stop sharing". */
  phase: "idle" | "starting" | "ready" | "stopped";
  model: ModelProgress | null;
  playing: boolean;
  /** What you hear now (the seek target while catching up), track ms. */
  heardMs: number;
  catching: boolean;
  /** Seconds until new audio, roughly, while catching up (null otherwise). */
  catchLeftS: number | null;
  /** The parts were playing and the Deck went away (window closed, sharing stopped). */
  deckClosed: boolean;
  loop: LoopState | null;
  /** The looped drums' split (null without a loop in memory). */
  drums: DrumSplitState | null;
  /** The looped "other" part's listening aids (null without a loop in memory). */
  aids: AidsState | null;
  /** Graders' test loop (listenLocal): share of the loop separated so far, null otherwise. */
  localPrep: number | null;
  chords: (string | null)[];
  stats: LiveStats | null;
  error: string | null;
};

type Gate = { since: number; targetMs: number; fromMs: number; captureFrom: number | null };
type Run = { captureFrom: number; offsetS: number };
type Loop = {
  startMs: number; endMs: number; state: "filling" | "memory";
  buf: LoopBuffer | null;
  audio: AudioBuffer[] | null; // memory: one stereo buffer per part
  sources: AudioBufferSourceNode[];
  t0: number; // memory: ctx time at which the loop was at startMs
  laps: number; // passes that reached the loop's end without all of it
  graceAt?: number; // ctx time a nearly full pass started waiting for its last regions
  drum?: DrumLoop | null; // memory: the drums part split into finer parts (Phase 8)
  aids?: AidsLoop | null; // memory: the "other" part's listening aids (Phase 8 slice 2)
  /** The source playing each part whole (null once its finer parts play instead). */
  whole?: (AudioBufferSourceNode | null)[];
};
type AidsLoop = {
  job: number | null; state: AidsState["state"]; progress: number; inMemoryAt: number;
  audio: AudioBuffer[] | null; // memory: held, struck, centre, wide, low, mid, high (stereo each)
  levelsDb: Record<AidPart, number> | null; sumDb: Record<Aid, number> | null; readyMs: number | null; ms: number | null; error: string | null;
};
type DrumLoop = {
  job: number | null; state: DrumSplitState["state"]; done: number; total: number;
  inMemoryAt: number; splitAt: number | null; readyMs: number | null; splitMs: number | null;
  audio: AudioBuffer[] | null; // memory: kick, claps, hats, rest (stereo each)
  method: SplitMethod | null; unsure: Record<DrumSub, Unsure | null> | null; restDb: number | null; levelsDb: Record<DrumSub, number> | null; lowShares: Partial<Record<DrumSub, number>> | null; error: string | null;
};

export type TransportOptions = {
  url: string;
  bpm: number;
  originSec: number;
  bars: number;
  durationMs: number;
  /** Chords already known (from the saved map), one per 8 bars. */
  knownChords?: (string | null)[];
  /** Graders' runs: no sound out. */
  quiet?: boolean;
  /** Graders (E11): split the drums by rough bands, as without WebGPU, and never fetch the drum model. */
  roughSplit?: boolean;
  /** Phase 8 slice 3 (H6): a song you own, played from its stored parts; no Deck, no live separation. */
  own?: OwnSource;
  /** L344: the song as just heard, in this page's memory; no Deck. It belongs to the page, not to this transport. */
  heard?: HeardSong;
  /** Where the Deck page lives (the dev spike has its own). */
  deckPath?: string;
  hopS?: number;
  guardS?: number;
  /** Any change worth redrawing (not the moving playhead: poll `heardMs()` for that). */
  onChange?: (s: TransportState) => void;
  /** New chord names (cells that changed). Names only: save them with the map if wanted. */
  onChords?: (cells: (string | null)[], changed: number[]) => void;
  /** "catching up…" is over: new audio is playing. */
  onCaughtUp?: () => void;
  /** Part levels per bar already known (from the saved map). */
  knownLevels?: PartLevels | null;
  /** The separated parts' levels per bar changed (numbers only; save them with the map if wanted). */
  onLevels?: (levels: PartLevels) => void;
  /** U10-5: the drum split's parts (kick, claps, hats) per bar, already known from the saved map. */
  knownDrumLevels?: (number | null)[][] | null;
  /** U10-5: a loop's drums were split by the model: kick, claps and hats per bar (numbers only; save with the map). */
  onDrumLevels?: (levels: (number | null)[][]) => void;
};

export class LabTransport {
  private sep: Separator | null = null;
  private live: LiveParts | null = null;
  private deck: DeckRemote;
  private marks: { at: number; posMs: number; playing: boolean }[] = [];
  private gate: Gate | null = null;
  private run: Run | null = null;
  private unmuteAt: number | null = null;
  private loopS: Loop | null = null;
  private pausedMs = 0;
  private playingS = false;
  private phase: TransportState["phase"] = "idle";
  private model: ModelProgress | null = null;
  private stats: LiveStats | null = null;
  private error: string | null = null;
  private chordCells: ChordCells;
  private barLevels: BarLevels;
  /** U10-5: the split drum parts' levels per bar (rows kick, claps, hats, rest), where a loop was split. */
  private drumBars: BarLevels;
  private drumRun = 0;
  private deckStoppedAt: number | null = null;
  private wasCatching = false;
  private lastKey = "";
  private timer: ReturnType<typeof setInterval>;
  private dlStart = 0;
  private deckWaiters = new Set<() => void>();
  private recent: RecentParts | null = null;
  /** Playing from recent parts while the Deck catches up behind (LS1-4). */
  private mem: { t0: number; startMs: number; endMs: number; endAt: number; sources: AudioBufferSourceNode[] } | null = null;
  private analysers: StereoMeter[] = [];
  // Make (S3): "Mine" loops with the memory loop, in sync; B on the A/B turns it up (mineOn).
  private mine: { buf: AudioBuffer; src: AudioBufferSourceNode | null; fade: GainNode | null } | null = null;
  private mineOut: { gain: GainNode; an: StereoMeter } | null = null;
  private mineOnS = false;
  private deckClosed = false;
  private lastOrphanPause = 0;
  private dl = { t: 0, loaded: 0, speed: 0 };
  // Phase 8 (H1): the drum split worker, its model's state, and one gain per drum part (kick, claps,
  // hats, rest) into the drums part's gain; which of the three parts are heard.
  private splitter: DrumSplitter | null = null;
  private splitModel: { method: SplitMethod | null; why: string | null; download: { loaded: number; total: number } | null } = { method: null, why: null, download: null };
  private drumGains: { gains: GainNode[]; meters: StereoMeter[] } | null = null;
  private drumOn: boolean[] = [true, true, true];
  // Phase 8 slice 2 (H3): the aids worker, one gain per aid part into the "other" part's gain, and
  // which play (only the chosen aid's parts; all of them sum back to the part).
  private aidsSp: AidsSplitter | null = null;
  private aidGains: { gains: GainNode[]; meters: StereoMeter[] } | null = null;
  private aidOn: boolean[] = AID_PARTS.map((p) => p === "held" || p === "struck");
  private localPrep: number | null = null;
  /** Graders' test loop only: the clip's separated parts (8 channels), so its loop can move. */
  private localParts: Float32Array[] | null = null;
  /** A song you own (H6): its parts on disk, and what is playing from them outside a loop. */
  private own: OwnSource | null = null;
  private stream: { t0: number; startMs: number; next: number; endsAt: number; sources: AudioBufferSourceNode[]; reading: boolean; gen: number } | null = null;
  private ownGen = 0;
  /** L344: what plays from the heard song outside a memory loop (`t0`: ctx time of `startMs`, null until its first piece is split). */
  private hs: { t0: number | null; startMs: number; next: number; endsAt: number; endMs: number; sources: AudioBufferSourceNode[]; busy: boolean } | null = null;
  private heardSeen = new Set<number>();

  constructor(private o: TransportOptions) {
    this.chordCells = new ChordCells(o.bars, o.bpm, o.originSec, o.knownChords);
    this.barLevels = new BarLevels(o.bars, o.bpm, o.originSec, o.knownLevels);
    this.drumBars = new BarLevels(o.bars, o.bpm, o.originSec, o.knownDrumLevels);
    this.deck = new DeckRemote(o.url, (s) => this.onDeck(s));
    this.timer = setInterval(() => this.poll(), POLL_MS);
    if (o.own) {
      // H6: a song you own is ready at once: its parts are on disk, the audio starts on Play.
      this.own = o.own;
      const live = LiveParts.local(o.quiet);
      this.live = live;
      this.analysers = live.gains.map((g) => new StereoMeter(live.ctx, g));
      this.drumGainsOf(live);
      this.phase = "ready";
    } else if (o.heard) {
      // L344: ready at once; the splitter loads now so the first piece comes soon.
      const live = LiveParts.local(o.quiet);
      this.live = live;
      this.analysers = live.gains.map((g) => new StereoMeter(live.ctx, g));
      this.phase = "ready";
      this.prepare();
    }
  }

  // ── Setup ──────────────────────────────────────────────────────────────────────────────────────

  /** Starts the model download (cached after the first time). Safe to call more than once. */
  prepare() {
    if (this.sep) return this.sep;
    this.model = { loaded: 0, total: 0, downloading: false, etaS: null, ready: false, error: null };
    this.sep = new Separator((loaded, total) => {
      if (!this.model) return;
      const now = performance.now();
      if (!this.model.downloading) { this.dlStart = now; this.dl = { t: now, loaded, speed: 0 }; }
      // A moving average of the speed, and no estimate for the first 3 s (LS1-7).
      const dt = (now - this.dl.t) / 1000;
      if (dt > 0.2) {
        const inst = (loaded - this.dl.loaded) / dt;
        this.dl = { t: now, loaded, speed: this.dl.speed ? 0.8 * this.dl.speed + 0.2 * inst : inst };
      }
      const el = (now - this.dlStart) / 1000;
      const etaS = el >= 3 && this.dl.speed > 0 && total ? Math.max(0, (total - loaded) / this.dl.speed) : null;
      this.model = { ...this.model, loaded, total, downloading: true, etaS };
      this.emit(true);
    });
    this.sep.loaded.then(
      (m) => { this.model = { ...this.model!, loaded: m.bytes, total: m.bytes, etaS: 0, ready: true }; this.emit(true); },
      (e: Error) => { this.model = { ...this.model!, error: e.message }; this.emit(true); },
    );
    return this.sep;
  }

  /** Starts the drum model's download / load (cached after the first time). Safe to call more than once. */
  prepareDrums() {
    if (this.splitter) return this.splitter;
    this.splitter = new DrumSplitter({
      noGpu: this.o.roughSplit,
      onDownload: (loaded, total) => { this.splitModel = { ...this.splitModel, download: { loaded, total } }; this.emit(); },
    });
    this.splitter.loaded.then((m) => { this.splitModel = { method: m.method, why: m.why, download: null }; this.emit(true); });
    return this.splitter;
  }

  /** Opens the Deck window for this track. Call from a click. */
  openDeck() {
    this.prepare();
    return this.deck.openWindow(this.o.url, this.o.deckPath);
  }

  /**
   * L178, the first Play, from one click: opens the Deck window, waits for its first report (it
   * has loaded and carries its title, ~2 s), then asks Chrome to share it. Checked in Chrome 155
   * with fresh profiles (`/dev/lab-spike/share-test`):
   * - window.open uses up the click's activation, yet getDisplayMedia still opens the picker
   *   afterwards (no activation needed in Chrome 155);
   * - asking right after window.open (same task) opens the picker before the Deck tab has its
   *   title, so --auto-select-tab-capture-source-by-title missed it 3 of 4 times; sharing first, or
   *   an about:blank window navigated after, missed it every time;
   * - waiting for the Deck's first report, then asking: auto-select found it 2 of 2 (~2.3 s), and
   *   without the flag the picker opens with the Deck already listed.
   * With a Deck already open it shares at once, in the click (the dependable path, and the fallback
   * if a later Chrome requires the activation: the first Play leaves the Deck open, the second shares).
   * Throws LiveError("popup") when the Deck window was blocked (nothing is asked then).
   */
  async openDeckAndListen(waitMs = 5000) {
    if (this.deck.open) return this.listen(); // shares in this click
    const w = this.openDeck();
    if (!w) {
      this.error = "Chrome blocked the Deck window. Allow pop-ups for Six AM, then press Play again.";
      this.emit(true);
      throw new LiveError("popup", this.error);
    }
    this.phase = "starting";
    this.emit(true);
    await this.waitForDeck(waitMs);
    return this.listen();
  }

  /** Resolves on the Deck's next report, or after `ms` (true if it reported). */
  waitForDeck(ms: number) {
    return new Promise<boolean>((resolve) => {
      const t = setTimeout(() => { this.deckWaiters.delete(done); resolve(false); }, ms);
      const done = () => { clearTimeout(t); resolve(true); };
      this.deckWaiters.add(done);
    });
  }

  /**
   * Shares the Deck tab (Chrome's dialog) and starts separating, then plays from the start. Call
   * from a click on this visible tab. Throws LiveError (cancelled, no audio, hidden, unsupported).
   */
  async listen() {
    const sep = this.prepare();
    this.phase = "starting";
    this.error = null;
    this.emit(true);
    try {
      this.live = await LiveParts.start(sep, {
        hopS: this.o.hopS, guardS: this.o.guardS, muted: this.o.quiet, gated: true,
        onStats: (st) => { this.stats = st; },
        onRegion: (r) => this.onRegion(r),
        onEnded: () => this.onLiveEnded(),
      });
    } catch (e) {
      this.phase = "idle";
      this.error = e instanceof Error ? e.message : String(e);
      this.emit(true);
      throw e;
    }
    this.phase = "ready";
    this.deckClosed = false;
    // LS1-3: Deck reports are timed on the AudioContext's clock, and a new listen has a new one.
    // Old reports (from before the Deck was closed) would skew the new run's offset for as long as
    // they outnumbered new ones: the Lab waited ~30 s and resumed ~26 s late.
    this.marks = [];
    this.recent = new RecentParts(this.live.rate);
    // Graders (LS1 tester): what each part sends out after hear-only/mute, as a level.
    // Both channels' RMS (F2), the measure Make's A/B matches with (level.ts rmsDb).
    this.analysers = this.live.gains.map((g) => new StereoMeter(this.live!.ctx, g));
    this.play();
  }

  /**
   * Graders' test loop (Phase 8, /dev/drums-apart): plays a local 16-bar mix as the loop in memory,
   * with no Deck and no SoundCloud. The mix is separated here by the same htdemucs worker, window by
   * window (7.8 s windows, 1 s guard each side, 30 ms crossfades), then everything after is the app
   * as shipped: the loop plays from memory and the drums split in the background. `drums`, when
   * given, replaces the separated drums part (the spike's own htdemucs drums, for E4's reference).
   * Call from a click (it makes the AudioContext). Dev / sandbox only: the page that calls it is.
   */
  async listenLocal(load: () => Promise<{ mix: Float32Array[]; drums?: Float32Array[] }>) {
    if (this.live) return;
    const live = LiveParts.local(this.o.quiet);
    this.live = live;
    const sep = this.prepare();
    this.phase = "starting";
    this.localPrep = 0;
    this.emit(true);
    try {
      // shortcut: the test loop has no wrap crossfade (a click at the wrap is possible), and the map
      // past the clip (&pad) has no audio; fine for graders, not a product path.
      const [{ mix, drums }] = await Promise.all([load(), sep.loaded]);
      const n = mix[0].length, rate = live.rate;
      const guard = rate, fade = Math.round(0.03 * rate), region = WINDOW - 2 * guard;
      const out = Array.from({ length: 8 }, () => new Float32Array(n));
      for (let start = 0; start < n; start += region - fade) {
        const L = new Float32Array(WINDOW), R = new Float32Array(WINDOW);
        for (let i = 0; i < WINDOW; i++) { const j = start - guard + i; if (j >= 0 && j < n) { L[i] = mix[0][j]; R[i] = mix[1][j]; } }
        const r: Parts = await sep.separate(L, R, guard, region);
        if (this.barLevels.add(r.parts, 0, Math.min(region, n - start), start / rate, rate, 1).length) this.o.onLevels?.(this.levels());
        for (let c = 0; c < 8; c++) {
          const a = r.parts[c];
          for (let i = 0; i < region && start + i < n; i++) {
            const g = start > 0 && i < fade ? i / fade : 1;
            out[c][start + i] = out[c][start + i] * (1 - g) + a[i] * g;
          }
          a.fill(0);
        }
        this.localPrep = Math.min(1, (start + region) / n);
        this.emit();
      }
      if (drums) { out[0].set(drums[0].subarray(0, n)); out[1].set(drums[1].subarray(0, n)); }
      mix.forEach((a) => a.fill(0));
      drums?.forEach((a) => a.fill(0));
      // Sandbox audio (a scratch multitrack, not a stream): kept while the page is open so the loop
      // can be moved within the clip (T270: a loop moved mid-split restarts the split).
      this.localParts = out;
      this.analysers = live.gains.map((g) => new StereoMeter(live.ctx, g));
      this.localPrep = null;
      this.phase = "ready";
      this.playingS = true;
      this.enterLocalLoop(0, (n / rate) * 1000);
    } catch (e) {
      this.error = `The test loop couldn't start: ${e instanceof Error ? e.message : String(e)}`;
      this.phase = "idle";
      this.localPrep = null;
      live.stop();
      this.live = null;
      this.emit(true);
    }
  }

  /** The test loop: [startMs, endMs) of the clip as the loop in memory, playing, its drums split anew. */
  private enterLocalLoop(startMs: number, endMs: number) {
    const live = this.live, parts = this.localParts;
    if (!live || !parts) return;
    const rate = live.rate, n = parts[0].length;
    const a = Math.max(0, Math.min(n - 1, msToSamples(startMs, rate))), b = Math.max(a + 1, Math.min(n, msToSamples(endMs, rate)));
    const audio = [0, 1, 2, 3].map((p) => {
      const buf = live.ctx.createBuffer(2, b - a, rate);
      buf.copyToChannel(parts[p * 2].slice(a, b), 0);
      buf.copyToChannel(parts[p * 2 + 1].slice(a, b), 1);
      return buf;
    });
    this.dropLoop();
    this.loopS = { startMs: (a / rate) * 1000, endMs: (b / rate) * 1000, state: "memory", buf: null, audio, sources: [], t0: 0, laps: 0, drum: null };
    this.pausedMs = this.loopS.startMs;
    if (this.playingS) this.startLoopSources(this.loopS.startMs);
    this.startDrumSplit(this.loopS);
    this.startAids(this.loopS);
    this.emit(true);
  }

  // ── Transport ──────────────────────────────────────────────────────────────────────────────────

  get playing() { return this.playingS; }

  play() {
    if (!this.live) return;
    const l = this.loopS;
    if (this.own || this.o.heard) void this.live.ctx.resume();
    if (l?.state === "memory") { this.startLoopSources(this.pausedMs); this.playingS = true; this.emit(true); return; }
    if (this.own) {
      if (this.pausedMs >= this.o.durationMs - 500) this.pausedMs = 0;
      this.playingS = true;
      this.startStream(this.pausedMs);
      this.emit(true);
      return;
    }
    if (this.pausedMs >= this.o.durationMs - 1000) this.pausedMs = 0; // at the end: from the top
    if (this.o.heard) { this.playingS = true; this.error = null; this.startHeard(this.pausedMs); this.emit(true); return; }
    if (!this.startRecent(this.pausedMs)) this.seekLive(this.pausedMs);
  }

  pause() {
    if (!this.live || !this.playingS) return;
    this.pausedMs = this.heardMs();
    this.playingS = false;
    this.stopRecent();
    if (this.loopS?.state === "memory") this.stopLoopSources();
    else if (this.own) this.stopStream();
    else if (this.o.heard) this.stopHeard();
    else {
      this.deck.pause();
      this.setLive(false);
      this.gate = null;
      this.run = null;
      this.unmuteAt = null;
    }
    this.emit(true);
  }

  /** Seek to a track position. Inside a memory loop it jumps at once; elsewhere it catches up. */
  seek(ms: number) {
    ms = Math.max(0, Math.min(this.o.durationMs, ms));
    if (this.own) { this.seekOwn(ms); return; }
    // The test loop: outside the current loop goes back to the whole clip, then jumps in memory.
    if (this.localParts && this.loopS && (ms < this.loopS.startMs || ms >= this.loopS.endMs)) this.setLoop(null);
    const l = this.loopS;
    if (l && (ms < l.startMs || ms >= l.endMs)) this.setLoop(null, false);
    else if (l?.state === "memory") {
      this.pausedMs = ms;
      if (this.playingS) this.startLoopSources(ms);
      this.emit(true);
      return;
    }
    if (this.playingS && this.o.heard) { this.startHeard(ms); this.emit(true); }
    else if (this.playingS) { if (!this.startRecent(ms)) this.seekLive(ms); }
    else { this.pausedMs = ms; this.emit(true); }
  }

  /** Which parts are heard: drums, bass, other, vocals. */
  setParts(on: boolean[], level: number | number[] = 1) { this.live?.setParts(on, level); }

  /**
   * Loops [startMs, endMs) (at most 16 bars, timing.ts loopBars), or ends the loop with null. The
   * first pass plays live and fills the buffer; from then on it replays from memory.
   */
  setLoop(range: { startMs: number; endMs: number } | null, resume = true) {
    if (this.own) { void this.setOwnLoop(range); return; }
    if (this.o.heard) { void this.setHeardLoop(range, resume); return; }
    // The test loop (no Deck): any loop inside the clip comes from memory at once; none = the whole clip.
    if (this.localParts && this.live) {
      const n = this.localParts[0].length, endMs = (n / this.live.rate) * 1000;
      this.enterLocalLoop(range ? Math.max(0, range.startMs) : 0, range ? Math.min(endMs, range.endMs) : endMs);
      return;
    }
    const wasMemory = this.loopS?.state === "memory";
    const at = this.heardMs();
    this.dropLoop();
    if (!range) {
      if (wasMemory && resume) { if (this.playingS) this.seekLive(at); else this.pausedMs = at; }
      this.emit(true);
      return;
    }
    const rate = this.live?.rate ?? 44100;
    const len = msToSamples(range.endMs - range.startMs, rate);
    this.loopS = { ...range, state: "filling", buf: new LoopBuffer(len, Math.round(TAIL_S * rate)), audio: null, sources: [], t0: 0, laps: 0 };
    const inside = at >= range.startMs && at < range.endMs;
    // Owner bug (27 Oct): looping from mid-section kept playing to the loop's end, then threw that
    // pass away and filled a whole second pass (~50 s for 16 bars, "Make never starts"). Now the
    // stretch already heard comes from the recent parts in memory (the same run, so the joins line
    // up); if they don't reach back to the loop's start, it goes back to the start at once.
    if (this.playingS && this.run && inside && !wasMemory) { if (!this.prefillLoop(this.loopS, at)) this.seekLive(range.startMs); }
    else if (this.playingS) this.seekLive(range.startMs);
    else this.pausedMs = range.startMs;
    this.emit(true);
  }

  /** Copies the loop's start up to now from the recent parts into its buffer; false when they don't reach back. */
  private prefillLoop(l: Loop, atMs: number): boolean {
    const recent = this.recent, rate = this.live?.rate;
    if (!recent || !rate || !l.buf) return false;
    if (atMs - l.startMs < 300) return true; // just started: this pass fills it
    const start = Math.round((l.startMs / 1000) * rate);
    // At the track's start a run begins a little after 0 (≤ 1 s): that head counts as silence.
    const from = l.startMs < PRE_ROLL_MS ? recent.firstHeld(start, rate) ?? start : start;
    const until = recent.coveredUntil(from);
    if (until === null || until < Math.round((atMs / 1000) * rate) - rate * 0.5) return false;
    const chans = recent.build(from, Math.min(until, start + l.buf.total));
    if (!chans) return false;
    if (from > start) l.buf.fillSilence(from - start);
    l.buf.write(chans, from - start);
    chans.forEach((a) => a.fill(0));
    return true;
  }

  /**
   * One part of the loop held in memory (0 drums, 1 bass, 2 other, 3 vocals), for Make's pattern,
   * patch matching and A/B (L161): the in-memory arrays themselves, valid only while the loop is
   * on. Null before the loop is in memory. Read it; never store or send it.
   */
  loopPart(p: number): { left: Float32Array; right: Float32Array; rate: number; startMs: number; endMs: number } | null {
    const l = this.loopS;
    const b = l?.state === "memory" ? l.audio?.[p] : null;
    return b && l ? { left: b.getChannelData(0), right: b.getChannelData(1), rate: b.sampleRate, startMs: l.startMs, endMs: l.endMs } : null;
  }

  /**
   * Phase 8: one of the looped drums' finer parts (kick, claps, hats, rest), in memory, once split.
   * Null before. Read it; never store or send it (C2).
   */
  loopDrumPart(p: DrumSub | "rest"): { left: Float32Array; right: Float32Array; rate: number } | null {
    const b = this.loopS?.drum?.audio?.[p === "rest" ? 3 : DRUM_SUBS.indexOf(p)];
    return b ? { left: b.getChannelData(0), right: b.getChannelData(1), rate: b.sampleRate } : null;
  }

  /**
   * Which drum parts are heard (kick, claps, hats), inside the drums part's own gain (setParts).
   * The rest plays only while all three are on, so the whole kit sounds as before and a part heard
   * alone is just that part. Before the split is ready the whole drums part plays (it has no parts yet).
   */
  setDrumParts(on: boolean[]) {
    this.drumOn = [0, 1, 2].map((i) => on[i] !== false);
    this.applyDrumGains();
  }

  /**
   * Graders (E6): kick + claps + hats + rest against the looped drums part, the error's level in dB
   * re the drums part (−120 = exact); and the same without the rest (how much the three parts miss).
   * Null before the split is ready. Numbers only.
   */
  drumSumDb(): { withRest: number; withoutRest: number } | null {
    const d = this.loopS?.drum?.audio, a = this.loopS?.audio?.[0];
    if (!d || !a) return null;
    let e = 0, e3 = 0, r = 0;
    for (let c = 0; c < 2; c++) {
      const x = a.getChannelData(c), ps = d.map((b) => b.getChannelData(c));
      for (let i = 0; i < x.length; i++) {
        const three = ps[0][i] + ps[1][i] + ps[2][i];
        const err = x[i] - three - ps[3][i], err3 = x[i] - three;
        e += err * err; e3 += err3 * err3; r += x[i] * x[i];
      }
    }
    const db = (v: number) => (r > 0 ? Math.max(-120, Math.round(10 * Math.log10(v / r + 1e-12) * 10) / 10) : -120);
    return { withRest: db(e), withoutRest: db(e3) };
  }

  /** Graders (E8): what each drum part sends out now, RMS dB (kick, claps, hats, rest; −120 when silent or not split). */
  drumLevels(): number[] {
    return [0, 1, 2, 3].map((i) => this.drumGains?.meters[i]?.db() ?? -120);
  }

  /**
   * Graders (E8, H4): records `seconds` of what is heard (before the master, so quiet runs work) and
   * returns its correlation with each looped part at the same loop position: the drums part, its
   * finer parts, the bass, other, vocals. Numbers only; the recording is dropped (C2).
   */
  async probe(seconds = 1.5): Promise<Record<string, number> | null> {
    const live = this.live, l = this.loopS;
    if (!live || !l?.audio || l.state !== "memory" || !this.playingS) return null;
    const ctx = live.ctx;
    await ctx.audioWorklet.addModule("/lab/stereo-tap.js").catch(() => {});
    const sum = ctx.createGain();
    const tap = new AudioWorkletNode(ctx, "stereo-tap");
    const from: AudioNode[] = [...live.gains, ...(this.mineOut ? [this.mineOut.gain] : [])];
    from.forEach((g) => g.connect(sum));
    sum.connect(tap);
    const blocks: { frame: number; l: Float32Array; r: Float32Array }[] = [];
    tap.port.onmessage = (e: MessageEvent<{ frame: number; l: Float32Array; r: Float32Array }>) => { blocks.push(e.data); };
    tap.port.postMessage({ on: true });
    await new Promise((r) => setTimeout(r, seconds * 1000));
    tap.port.postMessage({ on: false });
    tap.port.onmessage = null;
    from.forEach((g) => { try { g.disconnect(sum); } catch { /* gone */ } });
    sum.disconnect();
    const lp = this.loopS;
    if (lp !== l || !l.audio) return null;
    const dur = l.audio[0].length, rate = l.audio[0].sampleRate;
    const cands: Record<string, AudioBuffer | undefined> = {
      drums: l.audio[0], bass: l.audio[1], other: l.audio[2], vocals: l.audio[3],
      kick: l.drum?.audio?.[0], claps: l.drum?.audio?.[1], hats: l.drum?.audio?.[2], rest: l.drum?.audio?.[3],
      ...Object.fromEntries(AID_PARTS.map((p, i) => [p, l.aids?.audio?.[i]])),
    };
    const out: Record<string, number> = {};
    for (const [name, b] of Object.entries(cands)) {
      if (!b) continue;
      const x0 = b.getChannelData(0), x1 = b.getChannelData(1);
      let xy = 0, xx = 0, yy = 0;
      for (const bl of blocks) {
        for (let i = 0; i < bl.l.length; i++) {
          const pos = Math.round((((bl.frame + i) / rate - l.t0) * rate) % dur + dur) % dur;
          // Both channels (slice 2: a side-only part, like Wide, sums to nothing in mono).
          const a = x0[pos], b = x1[pos], yl = bl.l[i], yr = bl.r[i];
          xy += a * yl + b * yr; xx += a * a + b * b; yy += yl * yl + yr * yr;
        }
      }
      out[name] = xx > 0 && yy > 0 ? Math.round((xy / Math.sqrt(xx * yy)) * 1000) / 1000 : 0;
    }
    blocks.forEach((b) => { b.l.fill(0); b.r.fill(0); });
    return out;
  }

  /**
   * Make's "Mine" (S3): a stereo buffer that loops with the memory loop, starting with it at the
   * loop's start (its own length repeats; a buffer within 1% of the loop's length is fitted to it).
   * Swapped in place while playing, in sync, with a 15 ms crossfade. Null removes it. Not original
   * audio: it is the owner's own render (or an AI loop).
   */
  setMine(m: { left: Float32Array; right: Float32Array; rate: number } | null, owner: "bass" | "drums" | "melody" | "fx" | "all" = "bass") {
    const live = this.live;
    if (!m || !live) { this.stopMine(); this.mine = null; this.mineOwnerS = null; return; }
    this.mineOwnerS = owner;
    const loopLen = this.loopS?.audio?.[0]?.length ?? 0;
    const n = loopLen && Math.abs(m.left.length - loopLen) <= loopLen * 0.01 ? loopLen : m.left.length;
    const buf = live.ctx.createBuffer(2, n, m.rate);
    const safe = limitPeaks(m.left.subarray(0, n), m.right.subarray(0, n));
    buf.copyToChannel(safe.left as Float32Array<ArrayBuffer>, 0);
    buf.copyToChannel(safe.right as Float32Array<ArrayBuffer>, 1);
    this.mine = { buf, src: this.mine?.src ?? null, fade: this.mine?.fade ?? null };
    if (this.playingS && this.loopS?.state === "memory") this.startMine();
  }

  /** Phase 5: which Make family's sound Mine holds now (one buffer for every family). */
  get mineOwner() { return this.mine ? this.mineOwnerS : null; }
  private mineOwnerS: "bass" | "drums" | "melody" | "fx" | "all" | null = null;

  /** B on Make's A/B: Mine heard (the parts' gains are set separately with setParts). */
  setMineOn(on: boolean) {
    this.mineOnS = on;
    const o = this.mineOutput();
    if (o) o.gain.gain.setTargetAtTime(on ? 1 : 0, o.gain.context.currentTime, 0.01);
  }

  /** Mine's level now (dB RMS of both channels over ~186 ms, before the master), for graders; −120 when silent. */
  mineLevel(): number {
    return this.mineOut?.an.db() ?? -120;
  }

  /** Graders (owner's "thinner" note, 27 Oct): energy below 100 and 400 Hz, dB re total, of the original bass in the loop and of Mine. Numbers only. */
  weight(): { original: [number, number] | null; mine: [number, number] | null } {
    const o = this.loopPart(1), m = this.mine?.buf;
    const two = (l: Float32Array, r: Float32Array, rate: number): [number, number] => [bandShareDb(l, r, rate, 100), bandShareDb(l, r, rate, 400)];
    return { original: o ? two(o.left, o.right, o.rate) : null, mine: m ? two(m.getChannelData(0), m.getChannelData(1), m.sampleRate) : null };
  }

  /**
   * Graders (the closeness test, 27 Oct): the looped original bass analysed (closeness.ts, numbers
   * only), the drums' sub and low band per 16th (where the kick is), and Mine's report if there is one.
   */
  capture(onsets: number[]): { bass: LoopReport; kick: number[][]; mine: LoopReport | null; closeness: Closeness | null } | null {
    const b = this.loopPart(1), d = this.loopPart(0), m = this.mine?.buf;
    if (!b || !d) return null;
    const bpm = this.o.bpm;
    const mono = new Float32Array(d.left.length);
    for (let i = 0; i < mono.length; i++) mono[i] = (d.left[i] + d.right[i]) / 2;
    const kick = [band(mono, d.rate, 30, 60), band(mono, d.rate, 60, 120)].map((x) => stepEnergy(x, d.rate, bpm));
    const bass = analyseLoop(b.left, b.right, b.rate, bpm, onsets), mine = m ? analyseLoop(m.getChannelData(0), m.getChannelData(1), m.sampleRate, bpm, onsets) : null;
    return { bass, kick, mine, closeness: mine ? closeness(bass, mine) : null };
  }

  /**
   * Graders (Phase 5, Z5): the loudness of a looped part (0 drums, 1 bass, 2 other, 3 vocals) and of
   * Mine, RMS dB and LUFS over the whole loop, so A/B can be checked level-matched. Numbers only.
   */
  compareLevels(p: number): { original: { rmsDb: number; lufs: number } | null; mine: { rmsDb: number; lufs: number } | null } {
    const o = this.loopPart(p), m = this.mine?.buf;
    const lv = (s: { left: Float32Array; right: Float32Array; rate: number }) => ({ rmsDb: Math.round(rmsDb(s) * 100) / 100, lufs: Math.round(lufs(s) * 100) / 100 });
    return { original: o ? lv(o) : null, mine: m ? lv({ left: m.getChannelData(0), right: m.getChannelData(1), rate: m.sampleRate }) : null };
  }

  /** Graders (Phase 5, P8): the drums closeness of Mine against the looped drum part, measured here. Numbers only. */
  captureDrums(): DrumsCloseness | null {
    const d = this.loopPart(0), m = this.mine?.buf;
    if (!d || !m) return null;
    return drumsCloseness(drumsReport(d.left, d.right, d.rate, this.o.bpm), drumsReport(m.getChannelData(0), m.getChannelData(1), m.sampleRate, this.o.bpm));
  }

  private mineOutput() {
    const live = this.live;
    if (!live) return null;
    if (this.mineOut && this.mineOut.gain.context === live.ctx) return this.mineOut;
    const gain = live.ctx.createGain();
    gain.gain.value = this.mineOnS ? 1 : 0;
    gain.connect(live.master);
    this.mineOut = { gain, an: new StereoMeter(live.ctx, gain) };
    return this.mineOut;
  }

  /** Starts Mine in step with the memory loop (at `when`, default just ahead), replacing the old source. */
  private startMine(when?: number) {
    const live = this.live, l = this.loopS, m = this.mine, out = this.mineOutput();
    if (!live || !l || l.state !== "memory" || !m || !out) return;
    const ctx = live.ctx;
    const t = when ?? ctx.currentTime + 0.03;
    this.stopMine(t);
    const src = ctx.createBufferSource();
    src.buffer = m.buf;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = m.buf.duration;
    const fade = ctx.createGain();
    fade.gain.setValueAtTime(0, t);
    fade.gain.linearRampToValueAtTime(1, t + 0.015);
    src.connect(fade).connect(out.gain);
    const off = (((t - l.t0) % m.buf.duration) + m.buf.duration) % m.buf.duration;
    src.start(t, off);
    m.src = src; m.fade = fade;
  }

  private stopMine(at?: number) {
    const m = this.mine;
    if (!m?.src) return;
    const src = m.src, fade = m.fade, ctx = src.context, t = Math.max(at ?? 0, ctx.currentTime);
    if (fade) { fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(fade.gain.value, t); fade.gain.linearRampToValueAtTime(0, t + 0.015); }
    try { src.stop(t + 0.02); } catch { /* not started */ }
    src.onended = () => { src.disconnect(); fade?.disconnect(); };
    m.src = null; m.fade = null;
  }

  /** Each part's level per bar as heard so far (a copy). */
  levels(): PartLevels { return this.barLevels.levels.map((a) => [...a]); }

  /** What you hear now, track ms. */
  heardMs(): number {
    const live = this.live;
    if (!live) return this.pausedMs;
    const now = live.ctx.currentTime;
    const l = this.loopS;
    if (!this.playingS) return this.pausedMs;
    if (l?.state === "memory") return loopPositionMs(l.startMs, l.endMs, l.t0, now);
    if (this.own) return this.stream ? Math.min(this.o.durationMs, this.stream.startMs + Math.max(0, now - this.stream.t0) * 1000) : this.pausedMs;
    if (this.o.heard) { const h = this.hs; return !h ? this.pausedMs : h.t0 === null ? h.startMs : Math.min(this.o.durationMs, h.endMs, h.startMs + Math.max(0, now - h.t0) * 1000); }
    if (this.mem && now < this.mem.endAt) return this.mem.startMs + Math.max(0, now - this.mem.t0) * 1000;
    if (this.gate) return this.gate.fromMs;
    if (!this.run || (this.unmuteAt !== null && now < this.unmuteAt)) return this.pausedMs;
    return Math.min(this.o.durationMs, (now - live.delayS + this.run.offsetS) * 1000);
  }

  get catching() {
    if (!this.live || !this.playingS || this.loopS?.state === "memory") return false;
    const now = this.live.ctx.currentTime;
    if (this.o.heard) return !!this.hs && (this.hs.t0 === null || now >= this.hs.endsAt);
    if (this.mem && now < this.mem.endAt) return false;
    return isCatching(!!this.gate, this.unmuteAt, now);
  }

  /** Roughly how many seconds until new audio while catching up. */
  get catchLeftS(): number | null {
    if (!this.catching || !this.live) return null;
    const now = this.live.ctx.currentTime;
    // Counts down; past the usual wait the number goes (no "1 s" that never ends, LS1-N2).
    if (this.gate) { const left = Math.ceil(this.gate.since + CATCH_S - now); return left >= 1 ? left : null; }
    return this.unmuteAt !== null ? Math.max(1, Math.ceil(this.unmuteAt - now)) : null;
  }

  /** What each part (drums, bass, other, vocals) is sending out now, RMS dB after hear-only/mute
   *  (−120 for silence or before the parts play). For graders: a part you hear only should be
   *  well above −60 dB where its lane shows a block. */
  partLevels(): number[] {
    return [0, 1, 2, 3].map((p) => {
      return this.analysers[p]?.db() ?? -120;
    });
  }

  get state(): TransportState {
    const l = this.loopS;
    return {
      deckOpen: this.deck.open,
      phase: this.phase,
      model: this.model,
      playing: this.playingS,
      heardMs: this.heardMs(),
      catching: this.catching,
      catchLeftS: this.catchLeftS,
      deckClosed: this.deckClosed,
      loop: l ? { startMs: l.startMs, endMs: l.endMs, state: l.state, filled: l.state === "memory" ? 1 : l.buf?.progress ?? 0, etaS: this.fillEta(l), laps: l.laps, auto: !!this.o.heard } : null,
      drums: l?.state === "memory" && l.drum ? this.drumState(l.drum) : this.own ? this.ownDrumState() : null,
      aids: l?.state === "memory" && l.aids ? { state: l.aids.state, progress: l.aids.progress, levelsDb: l.aids.levelsDb, sumDb: l.aids.sumDb, readyMs: l.aids.readyMs, ms: l.aids.ms, error: l.aids.error } : null,
      localPrep: this.localPrep,
      chords: [...this.chordCells.cells],
      stats: this.stats,
      error: this.error,
    };
  }

  private drumState(d: DrumLoop): DrumSplitState {
    const m = this.splitModel;
    const progress = d.state === "ready" ? 1 : d.total ? d.done / d.total : 0;
    // Seconds left at the speed so far (after the first chunk, which includes the GPU warm-up).
    const el = d.splitAt !== null ? (performance.now() - d.splitAt) / 1000 : 0;
    const etaS = d.state === "splitting" && d.done >= 2 && d.total ? Math.max(1, Math.round((el / d.done) * (d.total - d.done))) : null;
    return {
      state: d.state, method: d.method ?? m.method, why: (d.method ?? m.method) === "bands" ? m.why : null,
      download: d.state === "model" ? m.download : null, progress, etaS, unsure: d.unsure,
      readyMs: d.readyMs, splitMs: d.splitMs, restDb: d.restDb, levelsDb: d.levelsDb, lowShares: d.lowShares, error: d.error,
    };
  }

  /** D-R4: how far the separated parts arrive ahead of what you hear (s), as last seen while filling. */
  private fillLeadS: number | null = null;

  private fillEta(l: Loop): number | null {
    if (l.state !== "filling" || !l.buf) return null;
    // L344: from memory it fills as fast as the splitter works, playing or not (3 s more while the splitter loads).
    if (this.o.heard) return Math.max(1, Math.ceil(((1 - l.buf.progress) * l.buf.total / TILE_STEP) * (this.o.heard.tileMs / 1000)) + (this.model?.ready ? 0 : 3));
    if (!this.playingS) return null;
    const rate = this.live?.rate ?? 44100;
    const posS = (this.heardMs() - l.startMs) / 1000, filledS = (l.buf.progress * l.buf.total) / rate;
    // Filling past the playhead, out of a catch-up: the gap is the lead the next first figure uses.
    if (!this.gate && posS > 0 && filledS > posS + 0.2 && filledS < (l.endMs - l.startMs) / 1000 - 0.2) this.fillLeadS = Math.min(10, filledS - posS);
    return loopFillEtaS({
      loopS: (l.endMs - l.startMs) / 1000, posS, filledS,
      catchLeftS: this.gate ? this.catchLeftS ?? 1 : null, catchS: CATCH_S, leadS: this.fillLeadS ?? undefined,
    });
  }

  /** Stops everything: sharing, the worker, the loop's memory, the Deck's playback. */
  dispose() {
    clearInterval(this.timer);
    setForeground(this, false);
    this.stopStream();
    this.own = null;
    this.stopHeard();
    this.stopRecent();
    this.recent?.clear();
    this.dropLoop();
    if (this.live) this.deck.pause();
    this.live?.stop();
    this.live = null;
    this.sep?.stop();
    this.sep = null;
    this.splitter?.stop();
    this.splitter = null;
    this.aidsSp?.stop();
    this.aidsSp = null;
    this.localParts?.forEach((a) => a.fill(0));
    this.localParts = null;
    this.deck.close();
  }

  // ── A song you own (Phase 8 slice 3, H6) ───────────────────────────────────────────────────────

  /** Outside a loop: the seven stored parts from `ms`, read from disk a few seconds ahead. */
  private startStream(ms: number) {
    const live = this.live, own = this.own;
    if (!live || !own) return;
    this.stopStream();
    const gen = ++this.ownGen;
    const from = Math.max(0, Math.min(own.frames, msToSamples(ms, own.rate)));
    const t0 = live.ctx.currentTime + 0.06;
    // Track ms `ms` (sample `from`) plays at t0.
    this.stream = { t0, startMs: ms, next: from, endsAt: t0, sources: [], reading: false, gen };
    void this.feedStream();
  }

  private async feedStream() {
    const live = this.live, own = this.own, st = this.stream;
    if (!live || !own || !st || st.reading) return;
    st.reading = true;
    const a = st.next, b = Math.min(own.frames, a + Math.round(OWN_CHUNK_S * own.rate));
    const names: PartFile[] = ["kick", "claps", "hats", "rest", "bass", "other", "vocals"];
    const chans = await Promise.all(names.map((p) => readPart(own.parts[p], a, b)));
    if (this.stream !== st || st.gen !== this.ownGen || !this.live) return;
    const ctx = live.ctx, g = this.drumGainsOf(live);
    const outs: AudioNode[] = [...g.gains, live.gains[1], live.gains[2], live.gains[3]];
    const when = st.t0 + (a - msToSamples(st.startMs, own.rate)) / own.rate;
    const late = Math.max(0, ctx.currentTime + 0.005 - when);
    chans.forEach(([L, R], i) => {
      const buf = ctx.createBuffer(2, b - a, own.rate);
      buf.copyToChannel(L, 0);
      buf.copyToChannel(R, 1);
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.connect(outs[i]);
      s.onended = () => { s.disconnect(); if (this.stream === st) st.sources = st.sources.filter((x) => x !== s); };
      s.start(when + late, late);
      st.sources.push(s);
    });
    st.next = b;
    st.endsAt = when + (b - a) / own.rate;
    st.reading = false;
    // The first read after a seek can be behind: catch up at once rather than waiting for the poll.
    if (st.next < own.frames && ctx.currentTime > st.endsAt - OWN_AHEAD_S) void this.feedStream();
  }

  private stopStream() {
    const st = this.stream;
    if (!st) return;
    this.ownGen++;
    for (const s of st.sources) { try { s.stop(); } catch { /* not started */ } s.disconnect(); }
    this.stream = null;
  }

  private seekOwn(ms: number) {
    const l = this.loopS;
    if (l?.state === "memory" && ms >= l.startMs && ms < l.endMs) {
      this.pausedMs = ms;
      if (this.playingS) this.startLoopSources(ms);
      this.emit(true);
      return;
    }
    if (l) { this.ownGen++; this.dropLoop(); }
    if (this.playingS) this.startStream(ms); else this.pausedMs = ms;
    this.emit(true);
  }

  /** Any section of a song you own loops at once from its stored parts: no filling, no model run. */
  private async setOwnLoop(range: { startMs: number; endMs: number } | null) {
    const live = this.live, own = this.own;
    if (!live || !own) return;
    const at = this.heardMs();
    if (!range) {
      this.ownGen++;
      this.dropLoop();
      if (this.playingS) this.startStream(at); else this.pausedMs = at;
      this.emit(true);
      return;
    }
    const gen = ++this.ownGen;
    const rate = own.rate;
    const a = Math.max(0, Math.min(own.frames - 1, msToSamples(range.startMs, rate))), b = Math.max(a + 1, Math.min(own.frames, msToSamples(range.endMs, rate)));
    const names: PartFile[] = ["kick", "claps", "hats", "rest", "bass", "other", "vocals"];
    const ch = await Promise.all(names.map((p) => readPart(own.parts[p], a, b)));
    if (gen !== this.ownGen || this.live !== live) { ch.forEach((x) => x.forEach((y) => y.fill(0))); return; }
    const ctx = live.ctx, n = b - a;
    const buf = (L: Float32Array<ArrayBuffer>, R: Float32Array<ArrayBuffer>) => { const x = ctx.createBuffer(2, n, rate); x.copyToChannel(L, 0); x.copyToChannel(R, 1); return x; };
    // The drums part is the sum of its four drum parts (it isn't stored twice).
    const dl = new Float32Array(n), dr = new Float32Array(n);
    for (let p = 0; p < 4; p++) { const [L, R] = ch[p]; for (let i = 0; i < n; i++) { dl[i] += L[i]; dr[i] += R[i]; } }
    const drums = [dl, dr];
    // H5's checks on this loop, as the drum split worker makes them for a streamed loop.
    // shortcut: on the main thread (~30 ms for 16 bars); move into a worker if it ever shows as a stutter.
    const groups = ch.slice(0, 3);
    const levelsDb = Object.fromEntries(DRUM_SUBS.map((p, i) => [p, Math.round(relDb(groups[i], drums) * 10) / 10])) as Record<DrumSub, number>;
    const shares = Object.fromEntries(DRUM_SUBS.flatMap((p, i) => { const c = LOW_CHECK[p]; return c ? [[p, lowShare(groups[i][0], groups[i][1], rate, c.hz)]] : []; })) as Partial<Record<DrumSub, number>>;
    const unsure = own.method === "model" ? unsureParts(Object.fromEntries(DRUM_SUBS.map((p, i) => [p, envelope(groups[i][0], groups[i][1])])) as Record<DrumSub, Float32Array>, envelope(dl, dr), shares) : { kick: null, claps: null, hats: null };
    const restDb = Math.round(relDb(ch[3], drums) * 10) / 10;
    const audio = [buf(dl, dr), buf(...ch[4]), buf(...ch[5]), buf(...ch[6])];
    const subs = ch.slice(0, 4).map(([L, R]) => buf(L, R));
    ch.forEach((x) => x.forEach((y) => y.fill(0)));
    dl.fill(0); dr.fill(0);
    const now = performance.now();
    const drum: DrumLoop = { job: null, state: "ready", done: 1, total: 1, inMemoryAt: now, splitAt: now, readyMs: 0, splitMs: 0, audio: subs, method: own.method, unsure, restDb, levelsDb, lowShares: shares, error: null };
    this.stopStream();
    this.dropLoop();
    const l: Loop = { startMs: (a / rate) * 1000, endMs: (b / rate) * 1000, state: "memory", buf: null, audio, sources: [], t0: 0, laps: 0, drum };
    this.loopS = l;
    this.pausedMs = at >= l.startMs && at < l.endMs ? at : l.startMs;
    if (this.playingS) this.startLoopSources(this.pausedMs);
    this.startAids(l);
    this.emit(true);
  }

  /** Outside a loop, a song you own is split everywhere already (its four drum parts play). */
  private ownDrumState(): DrumSplitState {
    const own = this.own!;
    return { state: "ready", method: own.method, why: own.method === "bands" ? own.why : null, download: null, progress: 1, etaS: null, unsure: null, readyMs: 0, splitMs: 0, restDb: null, levelsDb: null, lowShares: null, error: null };
  }

  // ── A song just heard, in this page's memory (L344) ────────────────────────────────────────────

  /** Outside a memory loop: the parts from `ms`, piece by piece, each split just before it is needed. */
  private startHeard(ms: number) {
    this.stopHeard();
    this.pausedMs = ms;
    this.hs = { t0: null, startMs: ms, next: tileOf(msToSamples(ms, HEARD_RATE)), endsAt: 0, endMs: ms, sources: [], busy: false };
    void this.feedHeard();
  }

  private async feedHeard() {
    const live = this.live, song = this.o.heard, h = this.hs, sep = this.sep;
    if (!live || !song || !sep || !h || h.busy) return;
    const k = h.next, at = k * TILE_STEP, rate = HEARD_RATE, l = this.loopS;
    if (at >= song.frames) return;
    if (l?.state === "filling" && at >= msToSamples(l.endMs, rate)) return; // the loop is about to take over
    h.busy = true;
    try {
      const parts = await song.tile(k, sep);
      if (this.hs !== h || !this.live) return;
      this.noteHeard(k, parts);
      const ctx = live.ctx, from = Math.max(at, msToSamples(h.startMs, rate));
      const soonest = ctx.currentTime + 0.05;
      const startS = h.startMs / 1000;
      h.t0 ??= soonest;
      // Split later than it was due (a busy computer): everything after moves back, nothing is skipped.
      const due = h.t0 + from / rate - startS;
      if (due < soonest) h.t0 += soonest - due;
      const when = h.t0 + from / rate - startS;
      for (let p = 0; p < 4; p++) {
        const buf = ctx.createBuffer(2, TILE, rate);
        for (let c = 0; c < 2; c++) {
          // The first and last 30 ms cross into the neighbouring pieces.
          const a = Float32Array.from(parts[p * 2 + c]);
          for (let i = 0; i < TILE_FADE; i++) { if (k > 0) a[i] *= i / TILE_FADE; a[TILE - 1 - i] *= (i + 1) / TILE_FADE; }
          buf.copyToChannel(a, c);
        }
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.connect(live.gains[p]);
        s.onended = () => { s.disconnect(); h.sources = h.sources.filter((x) => x !== s); };
        s.start(when, (from - at) / rate);
        h.sources.push(s);
      }
      h.next = k + 1;
      h.endMs = Math.min(song.frames, at + TILE_STEP) / rate * 1000;
      h.endsAt = h.t0 + h.endMs / 1000 - startS;
      this.emit(true);
    } catch (e) {
      if (this.hs === h) this.failHeard(e);
      return;
    } finally { h.busy = false; }
    if (this.hs === h && live.ctx.currentTime > h.endsAt - HEARD_AHEAD_S) void this.feedHeard();
  }

  private failHeard(e: unknown) {
    this.pausedMs = this.heardMs();
    this.stopHeard();
    this.playingS = false;
    this.error = `The parts couldn't be split: ${e instanceof Error ? e.message : String(e)}`;
    this.emit(true);
  }

  private stopHeard(at?: number) {
    const h = this.hs;
    if (!h) return;
    this.hs = null;
    for (const s of h.sources) { try { s.stop(at); } catch { /* not started */ } if (at === undefined) s.disconnect(); }
  }

  /** What a piece tells the lanes: chord names and part levels per bar (numbers only), once per piece. */
  private noteHeard(k: number, parts: Float32Array[]) {
    if (this.heardSeen.has(k)) return;
    this.heardSeen.add(k);
    const n = TILE_STEP, startSec = (k * TILE_STEP) / HEARD_RATE, mono = new Float32Array(n);
    for (let i = 0; i < n; i++) mono[i] = (parts[2][i] + parts[3][i] + parts[4][i] + parts[5][i]) / 4;
    const changed = this.chordCells.add(mono, HEARD_RATE, startSec);
    if (changed.length) this.o.onChords?.([...this.chordCells.cells], changed);
    if (this.barLevels.add(parts, 0, n, startSec, HEARD_RATE, 1).length) this.o.onLevels?.(this.levels());
  }

  /** Any section loops from memory as soon as its pieces are split (a few seconds), playing or paused. */
  private async setHeardLoop(range: { startMs: number; endMs: number } | null, resume: boolean) {
    const song = this.o.heard!, sep = this.prepare(), rate = HEARD_RATE, at = this.heardMs();
    const wasMemory = this.loopS?.state === "memory";
    this.dropLoop();
    if (!range) {
      if (this.playingS && wasMemory && resume) this.startHeard(at);
      else if (!this.playingS || wasMemory) this.pausedMs = at;
      this.emit(true);
      return;
    }
    const a = Math.max(0, msToSamples(range.startMs, rate)), len = msToSamples(range.endMs - range.startMs, rate);
    const buf = new LoopBuffer(len, Math.round(TAIL_S * rate));
    const l: Loop = { startMs: (a / rate) * 1000, endMs: ((a + len) / rate) * 1000, state: "filling", buf, audio: null, sources: [], t0: 0, laps: 0 };
    this.loopS = l;
    const inside = at >= l.startMs && at < l.endMs;
    if (!this.playingS) this.pausedMs = inside ? at : l.startMs;
    else if (!inside || !this.hs) this.startHeard(inside ? at : l.startMs);
    this.emit(true);
    try {
      for (let k = tileOf(a); k * TILE_STEP < a + buf.total; k++) {
        const parts = await song.tile(k, sep);
        if (this.loopS !== l || !this.live) return;
        this.noteHeard(k, parts);
        buf.write(parts, k * TILE_STEP - a, 0, TILE_FADE);
        this.emit(true);
      }
    } catch (e) {
      if (this.loopS === l) { this.dropLoop(); this.failHeard(e); }
      return;
    }
    const ctx = this.live!.ctx;
    l.audio = this.loopAudio(l, ctx);
    l.state = "memory";
    if (this.playingS) {
      // From what is playing to the same spot of the loop, at one scheduled moment.
      const when = ctx.currentTime + 0.05, h = this.hs;
      const pos = Math.max(l.startMs, h && h.t0 !== null ? Math.min(h.endMs, h.startMs + (when - h.t0) * 1000) : this.pausedMs);
      this.stopHeard(when);
      this.startLoopSources(pos < l.endMs ? pos : l.startMs + ((pos - l.startMs) % (l.endMs - l.startMs)), when);
    }
    this.startDrumSplit(l);
    this.startAids(l);
    this.emit(true);
  }

  // ── Internals ──────────────────────────────────────────────────────────────────────────────────

  /** Seek the Deck to `ms` (a pre-roll before a loop's start) and mute until new audio plays. */
  private seekLive(ms: number, keepRecent = false) {
    const live = this.live;
    if (!live) return;
    if (!keepRecent) this.stopRecent();
    const pre = this.loopS && Math.abs(ms - this.loopS.startMs) < 1 ? PRE_ROLL_MS : 0;
    const target = Math.max(0, ms - pre);
    this.setLive(false);
    this.gate = { since: live.ctx.currentTime, targetMs: target, fromMs: ms, captureFrom: null };
    this.run = null;
    this.unmuteAt = null;
    this.pausedMs = ms;
    this.playingS = true;
    this.deckStoppedAt = null;
    this.deck.seek(target);
    this.emit(true);
  }

  private setLive(on: boolean, at?: number, hard = false) {
    const live = this.live;
    if (!live) return;
    const now = live.ctx.currentTime;
    const t = Math.max(now, at ?? now);
    for (const g of live.liveIn) {
      g.gain.cancelScheduledValues(now);
      if (hard) g.gain.setValueAtTime(on ? 1 : 0, t);
      else g.gain.setTargetAtTime(on ? 1 : 0, t, 0.005);
    }
  }

  private onDeck(s: DeckState) {
    this.deckWaiters.forEach((f) => f());
    this.deckWaiters.clear();
    if (this.o.heard) return;
    const live = this.live;
    if (!live) {
      // A Deck left playing (the Lab was reloaded, sharing stopped): nobody hears its parts, and
      // without sharing its sound is the original, so stop it (LS1-8).
      if (s.playing && performance.now() - this.lastOrphanPause > 1000) { this.lastOrphanPause = performance.now(); this.deck.pause(); }
      this.emit();
      return;
    }
    live.noteDeck(s.pos, s.playing);
    const at = live.ctx.currentTime;
    this.marks.push({ at, posMs: s.pos, playing: s.playing });
    if (this.marks.length > KEEP_MARKS) this.marks.splice(0, this.marks.length - KEEP_MARKS);
    const g = this.gate;
    // The Deck is at the seek target: audio captured from now on is the new position.
    if (g && g.captureFrom === null && s.playing && at > g.since + 0.15 && Math.abs(s.pos - g.targetMs) < 1500) g.captureFrom = at + 0.05;
    // The Deck stopped by itself (the track ended, or someone paused it in its window).
    if (this.playingS && !g && this.loopS?.state !== "memory") this.deckStoppedAt = s.playing ? null : this.deckStoppedAt ?? at;
  }

  private onRegion(r: Region) {
    const live = this.live;
    if (!live) return;
    const rate = live.rate;
    const cs = r.captureStart, ce = cs + r.length / rate;
    const g = this.gate;
    if (g) {
      if (g.captureFrom === null) return;
      const offsetS = runOffset(this.marks, g.captureFrom);
      const t = gateResume({ cs, ce, captureFrom: g.captureFrom, offsetS, fromMs: g.fromMs, delayS: live.delayS });
      if (t === null || offsetS === null) return;
      this.run = { captureFrom: g.captureFrom, offsetS };
      // While recent parts still play, the live parts take over where they end (a jump of a few
      // hundred ms at most if the Deck was quicker than usual).
      const at = this.mem ? Math.max(t, this.mem.endAt) : t;
      this.unmuteAt = at;
      this.gate = null;
      this.setLive(true, at);
      const l = this.loopS;
      l?.buf?.reset(); // a loop fills from one run only, so its joins line up
      // A loop at the track's start has no pre-roll: what comes before the run's first sample is
      // the first moment of the track (≤ 1 s), taken as silence so the loop can complete.
      if (l?.buf && l.startMs < PRE_ROLL_MS && g.fromMs === l.startMs) {
        const firstMs = (Math.max(cs, g.captureFrom) + offsetS) * 1000;
        if (firstMs > l.startMs && firstMs - l.startMs <= PRE_ROLL_MS) l.buf.fillSilence(((firstMs - l.startMs) / 1000) * rate);
      }
    }
    const run = this.run;
    if (!run) return;
    const skip = Math.max(0, Math.round((run.captureFrom - cs) * rate));
    const startSec = cs + run.offsetS; // track time of the region's first sample

    // Recent parts (LS1-4): as played, crossfades and all, at their track position.
    if (this.recent && skip < r.length) this.recent.add(Math.round((startSec + skip / rate) * rate), r.parts.map((a) => faded(a.subarray(skip), Math.min(r.fade, r.length - skip))));

    // Chords: bass + other, read into chroma and dropped.
    if (skip < r.length) {
      const n = r.length - skip, mono = new Float32Array(n);
      for (let i = 0; i < n; i++) mono[i] = (r.parts[2][skip + i] + r.parts[3][skip + i] + r.parts[4][skip + i] + r.parts[5][skip + i]) / 4;
      const changed = this.chordCells.add(mono, rate, startSec + skip / rate);
      if (changed.length) this.o.onChords?.([...this.chordCells.cells], changed);
      // What each separated part plays, per bar (LS1-N1): a few numbers, the audio dropped.
      if (this.barLevels.add(r.parts, skip, r.length - skip, startSec + skip / rate, rate, run.captureFrom).length) this.o.onLevels?.(this.levels());
    }

    const l = this.loopS;
    if (l?.state === "filling" && l.buf) {
      l.buf.write(r.parts, Math.round((startSec - l.startMs / 1000) * rate), skip, r.fade);
      if (l.buf.complete) this.toMemory(l, run);
    }
  }

  /** The loop is all in memory: from its end on, replay it from there and let the Deck rest. */
  private toMemory(l: Loop, run: Run) {
    const live = this.live!;
    const ctx = live.ctx;
    l.audio = this.loopAudio(l, ctx);
    l.state = "memory";
    const T = playTimeOf(l.endMs, run.offsetS, live.delayS);
    const when = Math.max(T, ctx.currentTime + 0.02);
    this.setLive(false, when, true);
    this.startLoopSources(loopPositionMs(l.startMs, l.endMs, T, when), when);
    this.run = null;
    this.unmuteAt = null;
    this.deck.pause();
    this.startDrumSplit(l);
    this.startAids(l);
    this.emit(true);
  }

  /** The filled loop as one stereo buffer per part, its wrap crossfaded; the fill buffer is dropped. */
  private loopAudio(l: Loop, ctx: AudioContext) {
    const chans = l.buf!.build();
    l.buf!.drop();
    l.buf = null;
    return [0, 1, 2, 3].map((p) => {
      const b = ctx.createBuffer(2, chans[0].length, HEARD_RATE);
      b.copyToChannel(chans[p * 2], 0);
      b.copyToChannel(chans[p * 2 + 1], 1);
      chans[p * 2].fill(0); chans[p * 2 + 1].fill(0);
      return b;
    });
  }

  /**
   * H1: splits the looped drums part in the worker, off the main thread, while the loop plays. A
   * copy of the drums part goes to the worker (which zeroes it); the parts come back and replace the
   * drums part in the loop at the same sample position, so nothing stops or jumps.
   */
  private startDrumSplit(l: Loop) {
    if (!l.audio) return;
    // The drum model is fetched and its WebGPU session made only now, once htdemucs has done this
    // loop: the two never load together (slice 1 grade: one 29 ms underrun when they did).
    const sp = this.prepareDrums();
    const d: DrumLoop = { job: null, state: "model", done: 0, total: 0, inMemoryAt: performance.now(), splitAt: null, readyMs: null, splitMs: null, audio: null, method: null, unsure: null, restDb: null, levelsDb: null, lowShares: null, error: null };
    l.drum = d;
    const alive = () => this.loopS === l && l.drum === d && !!l.audio;
    sp.loaded.then(() => {
      if (!alive()) return;
      const src = l.audio![0];
      d.state = "splitting";
      d.splitAt = performance.now();
      this.emit(true);
      const job = sp.split(src.getChannelData(0).slice(), src.getChannelData(1).slice(), src.sampleRate, {
        onProgress: (done, total) => { d.done = done; d.total = total; this.emit(); },
      });
      d.job = job.id;
      return job.promise.then((res) => {
        if (!res) return;
        if (!alive() || !this.live) { res.parts.forEach((a) => a.fill(0)); return; }
        const ctx = this.live.ctx;
        // U10-5: where the model split the drums, Rebuild's drum hints come from these parts.
        if (res.method === "model" && this.drumBars.add(res.parts, 0, res.parts[0].length, l.startMs / 1000, src.sampleRate, ++this.drumRun).length) {
          this.o.onDrumLevels?.(this.drumBars.levels.slice(0, 3).map((a) => [...a]));
        }
        d.audio = [0, 1, 2, 3].map((p) => {
          const b = ctx.createBuffer(2, res.parts[p * 2].length, src.sampleRate);
          b.copyToChannel(res.parts[p * 2], 0);
          b.copyToChannel(res.parts[p * 2 + 1], 1);
          return b;
        });
        res.parts.forEach((a) => a.fill(0));
        Object.assign(d, { state: "ready", job: null, method: res.method, unsure: res.unsure, restDb: res.restDb, levelsDb: res.levelsDb, lowShares: res.lowShares, splitMs: res.ms, readyMs: Math.round(performance.now() - d.inMemoryAt) });
        if (this.playingS && l.state === "memory") this.swapInDrumParts(l, d);
        this.emit(true);
      });
    }).catch((e: Error) => { if (alive()) { d.state = "error"; d.error = e.message; this.emit(true); } });
  }

  /** The playing drums part hands over to its finer parts at one scheduled moment (sample-aligned). */
  private swapInDrumParts(l: Loop, d: DrumLoop) {
    const live = this.live;
    const w = l.whole?.[0];
    if (!live || !l.audio || !d.audio || !w) return;
    const ctx = live.ctx, g = this.drumGainsOf(live);
    const t = ctx.currentTime + 0.05;
    const dur = l.audio[0].duration;
    const off = (((t - l.t0) % dur) + dur) % dur;
    try { w.stop(t); } catch { /* not started */ }
    l.whole![0] = null;
    const subs = d.audio.map((b, i) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.loopStart = 0;
      s.loopEnd = b.duration;
      s.connect(g.gains[i]);
      s.start(t, off);
      return s;
    });
    l.sources.push(...subs);
  }

  /** The drum parts' gains (kick, claps, hats, rest) into the drums part's gain, made once per context. */
  private drumGainsOf(live: LiveParts) {
    if (this.drumGains && this.drumGains.gains[0].context === live.ctx) return this.drumGains;
    const gains = [0, 1, 2, 3].map(() => { const g = live.ctx.createGain(); g.connect(live.gains[0]); return g; });
    this.drumGains = { gains, meters: gains.map((g) => new StereoMeter(live.ctx, g)) };
    this.applyDrumGains();
    return this.drumGains;
  }

  private applyDrumGains() {
    const g = this.drumGains;
    if (!g) return;
    const on = [...this.drumOn, this.drumOn.every(Boolean)];
    const now = g.gains[0].context.currentTime;
    g.gains.forEach((x, i) => x.gain.setTargetAtTime(on[i] ? 1 : 0, now, 0.01));
  }

  /**
   * H3: the looped "other" part's listening aids, made in a worker (off the main thread) as soon as
   * the loop is in memory; they then play in the part's place at one sample-aligned moment.
   */
  // shortcut: all seven aid parts are kept as AudioBuffers (~80 MB for a 32 s loop at 44.1 kHz) so switching aids is instant; keep only the chosen aid's parts if memory bites on long loops.
  private startAids(l: Loop) {
    if (!l.audio) return;
    this.aidsSp ??= new AidsSplitter();
    const a: AidsLoop = { job: null, state: "splitting", progress: 0, inMemoryAt: performance.now(), audio: null, levelsDb: null, sumDb: null, readyMs: null, ms: null, error: null };
    l.aids = a;
    const alive = () => this.loopS === l && l.aids === a && !!l.audio;
    const src = l.audio[2];
    const job = this.aidsSp.split(src.getChannelData(0).slice(), src.getChannelData(1).slice(), src.sampleRate, (x) => { a.progress = x; this.emit(); });
    a.job = job.id;
    job.promise.then(async (res) => {
      if (!res) return;
      if (!alive() || !this.live) { res.parts.forEach((x) => x.fill(0)); return; }
      const ctx = this.live.ctx;
      // One buffer per task, so copying seven stereo parts never blocks the page in one go (slice 2: a 55 ms long task).
      const bufs: AudioBuffer[] = [];
      for (let i = 0; i < AID_PARTS.length; i++) {
        const b = ctx.createBuffer(2, res.parts[i * 2].length, src.sampleRate);
        b.copyToChannel(res.parts[i * 2], 0);
        b.copyToChannel(res.parts[i * 2 + 1], 1);
        res.parts[i * 2].fill(0); res.parts[i * 2 + 1].fill(0);
        bufs.push(b);
        await new Promise((r) => setTimeout(r, 0));
        if (!alive()) { bufs.forEach((x) => { x.getChannelData(0).fill(0); x.getChannelData(1).fill(0); }); res.parts.forEach((x) => x.fill(0)); return; }
      }
      a.audio = bufs;
      Object.assign(a, { state: "ready", job: null, progress: 1, levelsDb: res.levelsDb, sumDb: res.sumDb, ms: res.ms, readyMs: Math.round(performance.now() - a.inMemoryAt) });
      if (this.playingS && l.state === "memory") this.swapInAidParts(l, a);
      this.emit(true);
    }, (e: Error) => { if (alive()) { a.state = "error"; a.error = e.message; this.emit(true); } });
  }

  private swapInAidParts(l: Loop, a: AidsLoop) {
    const live = this.live;
    const w = l.whole?.[2];
    if (!live || !l.audio || !a.audio || !w) return;
    const ctx = live.ctx, g = this.aidGainsOf(live);
    const t = ctx.currentTime + 0.05;
    const dur = l.audio[2].duration;
    const off = (((t - l.t0) % dur) + dur) % dur;
    try { w.stop(t); } catch { /* not started */ }
    l.whole![2] = null;
    l.sources.push(...a.audio.map((b, i) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.loopStart = 0;
      s.loopEnd = b.duration;
      s.connect(g.gains[i]);
      s.start(t, off);
      return s;
    }));
  }

  private aidGainsOf(live: LiveParts) {
    if (this.aidGains && this.aidGains.gains[0].context === live.ctx) return this.aidGains;
    const gains = AID_PARTS.map(() => { const g = live.ctx.createGain(); g.connect(live.gains[2]); return g; });
    this.aidGains = { gains, meters: gains.map((g) => new StereoMeter(live.ctx, g)) };
    this.applyAidGains();
    return this.aidGains;
  }

  private applyAidGains() {
    const g = this.aidGains;
    if (!g) return;
    const now = g.gains[0].context.currentTime;
    g.gains.forEach((x, i) => x.gain.setTargetAtTime(this.aidOn[i] ? 1 : 0, now, 0.01));
  }

  /**
   * Which aid parts play inside the "other" part's gain (AID_PARTS order). Only the chosen aid's
   * parts are ever on, so with all of them on they sum to the part; before the aids are ready the
   * whole part plays.
   */
  setAidParts(on: boolean[]) {
    this.aidOn = AID_PARTS.map((_, i) => on[i] === true);
    this.applyAidGains();
  }

  /** Graders (H3): what each aid part sends out now, RMS dB (AID_PARTS order; −120 when silent or not ready). */
  aidLevels(): Record<AidPart, number> {
    return Object.fromEntries(AID_PARTS.map((p, i) => [p, this.aidGains?.meters[i]?.db() ?? -120])) as Record<AidPart, number>;
  }

  /** Graders (H3, E6-style): each aid's parts summed against the looped "other" part as it plays here (dB re the part; −120 = exact). */
  aidSumDb(): Record<Aid, number> | null {
    const a = this.loopS?.aids?.audio, o = this.loopS?.audio?.[2];
    if (!a || !o) return null;
    const part = [o.getChannelData(0), o.getChannelData(1)];
    const ch = (p: AidPart) => { const b = a[AID_PARTS.indexOf(p)]; return [b.getChannelData(0), b.getChannelData(1)]; };
    return Object.fromEntries(AIDS.map((x) => [x, Math.round(sumErrorDb(part, PARTS_OF[x].map(ch)) * 10) / 10])) as Record<Aid, number>;
  }

  /** One aid part of the loop, in memory, once ready (Make's A on Melody / FX plays it through setAidParts). */
  loopAidPart(p: AidPart): { left: Float32Array; right: Float32Array; rate: number } | null {
    const b = this.loopS?.aids?.audio?.[AID_PARTS.indexOf(p)];
    return b ? { left: b.getChannelData(0), right: b.getChannelData(1), rate: b.sampleRate } : null;
  }

  private startLoopSources(posMs: number, when?: number) {
    const live = this.live, l = this.loopS;
    if (!live || !l?.audio) return;
    this.stopLoopSources();
    const ctx = live.ctx;
    const t = when ?? ctx.currentTime + 0.02;
    const lenS = (l.endMs - l.startMs) / 1000;
    const offset = Math.max(0, Math.min(lenS - 1e-3, (posMs - l.startMs) / 1000));
    // Phase 8: once the drums are split, their parts play in the drums part's place (same sum).
    const split = l.drum?.audio ?? null;
    const g = split ? this.drumGainsOf(live) : null;
    // Phase 8 slice 2: once the aids are ready, they play in the "other" part's place (same sum).
    const aids = l.aids?.audio ?? null;
    const ga = aids ? this.aidGainsOf(live) : null;
    const plays: [AudioBuffer, AudioNode, number | null][] = l.audio.flatMap((b, p): [AudioBuffer, AudioNode, number | null][] =>
      p === 0 && split && g ? split.map((x, i): [AudioBuffer, AudioNode, null] => [x, g.gains[i], null])
        : p === 2 && aids && ga ? aids.map((x, i): [AudioBuffer, AudioNode, null] => [x, ga.gains[i], null])
          : [[b, live.gains[p], p]]);
    l.whole = [null, null, null, null];
    l.sources = plays.map(([b, out, whole]) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.loopStart = 0;
      s.loopEnd = b.duration;
      s.connect(out);
      s.start(t, offset);
      if (whole !== null) l.whole![whole] = s;
      return s;
    });
    l.t0 = t - offset;
    this.startMine(t);
  }

  private stopLoopSources() {
    const l = this.loopS;
    if (!l) return;
    for (const s of l.sources) { try { s.stop(); } catch { /* not started */ } s.disconnect(); }
    l.sources = [];
    l.whole = [null, null, null, null];
    this.stopMine();
  }

  /**
   * Plays from recent parts at `ms` at once, for CATCH_S seconds, while the Deck seeks to where
   * they end and the live parts take over there (LS1-4). False when they don't hold `ms`.
   */
  private startRecent(ms: number): boolean {
    const live = this.live, recent = this.recent;
    if (!live || !recent) return false;
    const rate = live.rate, from = Math.round((ms / 1000) * rate);
    const until = recent.coveredUntil(from);
    if (until === null) return false;
    const endMs = Math.min((until / rate) * 1000 - 20, ms + CATCH_S * 1000);
    // Only when memory covers the whole catch-up (LS1-N3): a short stretch of memory, then silence
    // while the Deck catches up, then the parts again, is worse than one clean wait.
    if (endMs - ms < CATCH_S * 1000 - 50) return false;
    const chans = recent.build(from, Math.round((endMs / 1000) * rate));
    if (!chans) return false;
    this.stopRecent();
    const ctx = live.ctx, when = ctx.currentTime + 0.03;
    const sources = [0, 1, 2, 3].map((p) => {
      const b = ctx.createBuffer(2, chans[0].length, rate);
      b.copyToChannel(chans[p * 2], 0);
      b.copyToChannel(chans[p * 2 + 1], 1);
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(live.gains[p]);
      src.onended = () => src.disconnect();
      src.start(when);
      return src;
    });
    chans.forEach((a) => a.fill(0));
    this.mem = { t0: when, startMs: ms, endMs, endAt: when + (endMs - ms) / 1000, sources };
    this.seekLive(endMs, true);
    return true;
  }

  private stopRecent() {
    if (!this.mem) return;
    for (const src of this.mem.sources) { try { src.stop(); } catch { /* not started */ } src.disconnect(); }
    this.mem = null;
  }

  /** Ends the loop and zeroes its audio (L161). */
  private dropLoop() {
    const l = this.loopS;
    if (!l) return;
    this.stopLoopSources();
    this.mine = null; // Mine belongs to this loop's reading
    if (l.drum) {
      if (l.drum.job !== null) this.splitter?.cancel(l.drum.job);
      l.drum.audio?.forEach((b) => { for (let c = 0; c < b.numberOfChannels; c++) b.getChannelData(c).fill(0); });
      l.drum.audio = null;
      l.drum = null;
    }
    if (l.aids) {
      if (l.aids.job !== null) this.aidsSp?.cancel(l.aids.job);
      l.aids.audio?.forEach((b) => { for (let c = 0; c < b.numberOfChannels; c++) b.getChannelData(c).fill(0); });
      l.aids.audio = null;
      l.aids = null;
    }
    l.buf?.drop();
    l.audio?.forEach((b) => { for (let c = 0; c < b.numberOfChannels; c++) b.getChannelData(c).fill(0); });
    l.audio = null;
    l.buf = null;
    this.loopS = null;
  }

  private onLiveEnded() {
    // Resume where you were (LS1-3), not where the Deck had got to.
    if (this.live && this.phase === "ready") this.pausedMs = this.heardMs();
    this.deckClosed = this.phase === "ready";
    this.stopRecent();
    this.recent?.clear();
    this.recent = null;
    this.analysers = [];
    this.dropLoop();
    this.live = null;
    this.gate = null;
    this.run = null;
    this.playingS = false;
    this.phase = "stopped";
    this.emit(true);
  }

  private poll() {
    const live = this.live;
    if (live && this.playingS && this.own && this.stream) {
      if (!this.stream.reading && this.stream.next < this.own.frames && live.ctx.currentTime > this.stream.endsAt - OWN_AHEAD_S) void this.feedStream();
      if (this.stream.next >= this.own.frames && live.ctx.currentTime >= this.stream.endsAt) { this.stopStream(); this.playingS = false; this.pausedMs = this.o.durationMs; this.emit(true); }
    }
    if (live && this.playingS && this.o.heard && this.hs) {
      const h = this.hs, now = live.ctx.currentTime;
      if (h.t0 !== null && h.next * TILE_STEP >= this.o.heard.frames && now >= h.endsAt) { this.stopHeard(); this.playingS = false; this.pausedMs = this.o.durationMs; this.emit(true); }
      else if (now > h.endsAt - HEARD_AHEAD_S) void this.feedHeard();
    }
    if (live && this.playingS && !this.own && !this.o.heard) {
      const now = live.ctx.currentTime;
      const l = this.loopS, run = this.run;
      // A pass reached the loop's end without all of it: go back to its start and fill it in one
      // run. A nearly full pass first waits up to 1.5 s for its last regions (separation running
      // late on a busy Mac used to re-seek every lap, so the loop never got into memory).
      if (l?.state === "filling" && l.buf && run && !this.gate && now >= playTimeOf(l.endMs, run.offsetS, live.delayS) - 0.02) {
        const nearly = l.buf.progress >= 0.95;
        if (nearly && l.graceAt === undefined) l.graceAt = now;
        if (!nearly || now - (l.graceAt ?? now) > 1.5) { l.laps++; l.graceAt = undefined; this.seekLive(l.startMs); }
      }
      // The Deck stopped by itself and what it played has been heard.
      if (this.deckStoppedAt !== null && now - this.deckStoppedAt > live.delayS + 0.3) {
        this.pausedMs = this.heardMs();
        this.playingS = false;
        this.deckStoppedAt = null;
        this.run = null;
        this.setLive(false);
        this.emit(true);
      }
      const c = this.catching;
      if (this.wasCatching && !c) this.o.onCaughtUp?.();
      this.wasCatching = c;
    }
    this.emit();
  }

  /** Calls onChange when something discrete changed (or always, with force). */
  private emit(force = false) {
    // H6: the background split of a song you own gives way while this Lab separates live.
    setForeground(this, !!this.live && this.playingS && !this.own && !this.localParts);
    if (!this.o.onChange) return;
    const s = this.state;
    const key = JSON.stringify([s.deckOpen, s.phase, s.playing, s.catching, s.catchLeftS, s.loop?.state, s.loop?.startMs, Math.round((s.loop?.filled ?? 0) * 20), s.loop?.etaS, s.loop?.laps, s.error, s.model?.ready,
      s.drums?.state, s.drums?.method, Math.round((s.drums?.progress ?? 0) * 20), s.drums?.etaS, s.drums?.download ? Math.round((s.drums.download.loaded / (s.drums.download.total || 1)) * 50) : null, s.localPrep === null ? null : Math.round(s.localPrep * 20),
      s.aids?.state, Math.round((s.aids?.progress ?? 0) * 10)]);
    if (!force && key === this.lastKey) return;
    this.lastKey = key;
    this.o.onChange(s);
  }
}
