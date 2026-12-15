// Songs you own (Phase 8 slice 3, H6): sizes and the split's progress in words. Plain functions so
// the numbers on screen (and what graders read) are tested.

/** Bytes as the list shows them: "388 MB", "1.2 GB", "820 KB" (1 MB = 1,000,000 bytes, as Finder counts). */
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(bytes >= 1e10 ? 0 : 1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

/** What the heading's total counts: every song kept, the one being split included (its parts so far). */
export function totalBytes(songs: { bytes: number; removing?: boolean }[]): number {
  return songs.reduce((t, s) => t + (s.removing ? 0 : Math.max(0, s.bytes || 0)), 0);
}

/** Bytes one stored stereo part takes: 16-bit samples, two channels. */
export function partBytes(frames: number): number {
  return Math.max(0, Math.round(frames)) * 4;
}

/** The split's stages and their share of the time (measured on a 2.5-min MP3, M-series Mac: analyse 7 s, parts 20 s, drums 63 s). */
export const STAGES = ["copy", "decode", "analyse", "parts", "drums", "save"] as const;
export type Stage = (typeof STAGES)[number];
const WEIGHT: Record<Stage, number> = { copy: 0.005, decode: 0.005, analyse: 0.07, parts: 0.22, drums: 0.69, save: 0.01 };

/** 0–1 of the whole job, from the stage and how far into it (0–1). */
export function jobProgress(stage: Stage, within: number): number {
  let done = 0;
  for (const s of STAGES) {
    if (s === stage) return Math.min(1, done + WEIGHT[s] * Math.max(0, Math.min(1, within)));
    done += WEIGHT[s];
  }
  return 1;
}

/**
 * Time left, in the row's words: "2 min left", "about a minute left", "under a minute left"; null
 * until there is a speed to go by. The speed is measured from `from` (the progress when timing
 * started, U10-3: the split times itself from the parts stage on, so a cold model download in the
 * analysis doesn't skew it) and needs 2 % of progress since then.
 */
export function etaText(progress: number, elapsedMs: number, from = 0): string | null {
  const done = progress - from;
  if (!(done >= 0.02) || progress >= 1 || elapsedMs <= 0) return null;
  const leftS = (elapsedMs / 1000) * ((1 - progress) / done);
  if (leftS < 45) return "under a minute left";
  if (leftS < 90) return "about a minute left";
  return `${Math.round(leftS / 60)} min left`;
}
