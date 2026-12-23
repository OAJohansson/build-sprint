// Rebuild's Original for a song you own (Phase 8 slice 3, H6): the file itself (the owner's kept
// copy), played here, not in the Deck. It answers like the Deck does (DeckRemote's shape), so the
// Mine / Original switch works unchanged. The decoded file lives in memory while the Studio is open.
import type { DeckState } from "@/lib/lab/deck-protocol";
import { decodeAudioFile } from "./decode";
import { sourceFile } from "./store";

// shortcut: the whole file is decoded into memory for Original (~127 MB for 6 min); stream it from the kept copy if memory bites.
export class OwnOriginal {
  private ctx: AudioContext | null = null;
  private buf: Promise<AudioBuffer | null> | null = null;
  private src: AudioBufferSourceNode | null = null;
  private at = { t0: 0, from: 0 };
  private pausedMs = 0;
  private timer: ReturnType<typeof setInterval>;
  last: DeckState | null = null;
  /** The file is on this computer: Original is always there. */
  readonly open = true;

  constructor(private id: string, private onState: (s: DeckState) => void) {
    this.timer = setInterval(() => this.report(), 100);
  }

  private load() {
    this.ctx ??= new AudioContext({ sampleRate: 44100, latencyHint: "playback" });
    const ctx = this.ctx;
    this.buf ??= sourceFile(this.id).then(async (f) => {
      if (!f) return null;
      const { ch } = await decodeAudioFile(await f.arrayBuffer());
      const b = ctx.createBuffer(2, ch[0].length, 44100);
      b.copyToChannel(ch[0], 0);
      b.copyToChannel(ch[1], 1);
      return b;
    }).catch(() => null);
    return this.buf;
  }

  private get playing() { return !!this.src; }
  private pos() { return this.src && this.ctx ? this.at.from + Math.max(0, this.ctx.currentTime - this.at.t0) * 1000 : this.pausedMs; }
  private state(extra: Partial<DeckState> = {}): DeckState {
    return { kind: "state", url: this.id, title: "", pos: this.pos(), playing: this.playing, durationMs: 0, ...extra };
  }
  private report() { const s = this.state(); this.last = s; this.onState(s); }

  /** Plays the file from `ms` (as the Deck's seek does), then reports where it landed. */
  seek(ms: number) {
    const target = Math.max(0, Math.round(ms));
    void this.load().then((b) => {
      const ctx = this.ctx;
      if (!b || !ctx) return;
      void ctx.resume();
      this.stopSrc();
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      const t = ctx.currentTime + 0.03;
      s.start(t, Math.min(b.duration, target / 1000));
      s.onended = () => { if (this.src === s) { this.pausedMs = this.pos(); this.src = null; } };
      this.src = s;
      this.at = { t0: t, from: target };
      const landed = this.state({ pos: target, playing: true, landed: target });
      this.last = landed;
      this.onState(landed);
    });
  }

  play() { this.seek(this.pausedMs); }
  pause() { this.pausedMs = this.pos(); this.stopSrc(); }
  openWindow() { return null; }

  private stopSrc() {
    const s = this.src;
    this.src = null;
    if (s) { s.onended = null; try { s.stop(); } catch { /* not started */ } s.disconnect(); }
  }

  close() {
    clearInterval(this.timer);
    this.stopSrc();
    void this.ctx?.close();
    this.ctx = null;
    this.buf = null;
  }
}
