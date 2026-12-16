// Songs you own: the whole-song split runs in the background while a streamed song may be playing in
// the Lab, whose live separation must never fall behind (no stutter). The Lab says when it's
// separating live; the split then leaves the GPU most of the time (it waits twice as long as each
// window took). Also counts model runs for graders (E9: a reopened song runs none).
const live = new Set<object>();

export function setForeground(who: object, on: boolean) {
  if (on) live.add(who); else live.delete(who);
}
export const foregroundBusy = () => live.size > 0;

export type ModelRuns = { separate: number; drumSplit: number; ears: number };
declare global { interface Window { __sixamModelRuns?: ModelRuns } }

/** Counts one model run (graders read window.__sixamModelRuns). */
export function countRun(kind: keyof ModelRuns) {
  if (typeof window === "undefined") return;
  const r = (window.__sixamModelRuns ??= { separate: 0, drumSplit: 0, ears: 0 });
  r[kind]++;
}
