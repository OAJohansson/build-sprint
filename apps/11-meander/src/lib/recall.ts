// Your thread's spacing rules (L70–L73, T151, T154, T157): when each recall question comes due, which (at most two)
// are asked today, a school's standing, and the short time phrases the thread shows. Plain functions; "now" is passed
// in. Days are local calendar days, like the visit history: a mark at 23:59 and one at 00:01 are a day apart.
import { localDay } from "./visits";

/** Days to the next ask, by step: the first ask comes 2 days after opening (step 0); each "got it" climbs a step. */
// shortcut: one fixed ladder for every question and reader (brief §6), no ease per question; move to a fitted scheduler (FSRS-style) only if the owner's week shows "got it" bunching or slipping on one rung.
export const LADDER = [2, 5, 14, 30] as const;
/** Days between a school's three questions first coming due (link, then idea, then who), so a school doesn't arrive
 * all at once. */
export const STAGGER = 3;
/** At most this many questions a day (T151); the rest wait quietly and are never shown as overdue. */
export const PER_DAY = 2;

export type Mark = "got" | "partly" | "notyet";
/** One thing that happened to a question. Only the mark and the time are kept; typed words never are (T152).
 * "skip" is "Not now": it uses up one of today's turns and leaves the schedule alone. */
export type RecallEvent = { q: string; at: string; mark: Mark | "skip" };

/** What the rules need to know about a question (a `RecallQuestion` fits). */
export type QuestionRef = { id: string; field: string; school: string; order: number };

export type QuestionState = {
  q: QuestionRef;
  /** Index into LADDER: how far up the ladder this question is. */
  step: number;
  /** The local day ("YYYY-MM-DD") it is next asked on, or after. */
  dueDay: string;
  /** Its marks, oldest first (skips left out). */
  marks: RecallEvent[];
};

export type Standing = "kept" | "fading" | "not-asked";

const DAY = 864e5;

/** "2026-01-31" + 1 → "2026-02-01". Built from local dates, so a daylight-saving change never shifts the day. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

/** Whole calendar days from `a` to `b` (positive when `b` is later). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / DAY);
}

const isMark = (e: RecallEvent): e is RecallEvent & { mark: Mark } => e.mark === "got" || e.mark === "partly" || e.mark === "notyet";
const byTime = (a: RecallEvent, b: RecallEvent) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

/** The gap a mark sets: got it climbs a step, partly asks again at the same step, not yet starts over in 2 days. */
export function afterMark(step: number, mark: Mark): { step: number; days: number } {
  if (mark === "notyet") return { step: 0, days: LADDER[0] };
  const next = mark === "got" ? Math.min(step + 1, LADDER.length - 1) : step;
  return { step: next, days: LADDER[next] };
}

/** One question's schedule from when its school was first opened and its marks. */
export function scheduleOf(q: QuestionRef, openedAt: string, events: RecallEvent[]): QuestionState {
  const marks = events.filter((e) => e.q === q.id && isMark(e)).sort(byTime);
  let step = 0;
  let dueDay = addDays(localDay(openedAt), LADDER[0] + q.order * STAGGER);
  for (const e of marks) {
    const next = afterMark(step, e.mark as Mark);
    step = next.step;
    dueDay = addDays(localDay(e.at), next.days);
  }
  return { q, step, dueDay, marks };
}

/** Schedules for the questions of schools you've opened. `opened` maps "field:school" to when it was first opened;
 * questions of schools never opened, and events for questions the content no longer has, are left out. */
export function scheduleAll(questions: QuestionRef[], opened: Record<string, string>, events: RecallEvent[]): QuestionState[] {
  return questions.flatMap((q) => {
    const at = opened[`${q.field}:${q.school}`];
    return at ? [scheduleOf(q, at, events)] : [];
  });
}

const earliest = (a: QuestionState, b: QuestionState) =>
  a.dueDay < b.dueDay ? -1 : a.dueDay > b.dueDay ? 1 : a.q.order - b.q.order;

/** Today's questions (T151): at most PER_DAY a day, counting what was already marked or put off today, never two about
 * the same school on one day, mixing topics when it can (L71). The longest-waiting go first; after weeks away it is
 * still only two, and the rest just wait. Stable through the day: marking or skipping one never brings in a new one. */
export function dueToday(states: QuestionState[], events: RecallEvent[], now: Date, max = PER_DAY): QuestionState[] {
  const today = localDay(now);
  const handled = new Set(events.filter((e) => localDay(e.at) === today).map((e) => e.q));
  const usedSchools = new Set<string>();
  const usedFields = new Set<string>();
  for (const s of states) if (handled.has(s.q.id)) { usedSchools.add(`${s.q.field}:${s.q.school}`); usedFields.add(s.q.field); }
  let slots = max - handled.size;
  const waiting = states.filter((s) => s.dueDay <= today && !handled.has(s.q.id)).sort(earliest);
  const picks: QuestionState[] = [];
  while (slots > 0) {
    const free = waiting.filter((s) => !picks.includes(s) && !usedSchools.has(`${s.q.field}:${s.q.school}`));
    const next = free.find((s) => !usedFields.has(s.q.field)) ?? free[0];
    if (!next) break;
    picks.push(next);
    usedSchools.add(`${next.q.field}:${next.q.school}`);
    usedFields.add(next.q.field);
    slots--;
  }
  return picks;
}

/** The next ask after today's: a question already due but waiting counts as tomorrow, everything else on its day. */
export function nextAsk(states: QuestionState[], events: RecallEvent[], now: Date): { state: QuestionState; day: string } | null {
  const today = localDay(now);
  const picked = new Set(dueToday(states, events, now).map((s) => s.q.id));
  const tomorrow = addDays(today, 1);
  const rest = states
    .filter((s) => !picked.has(s.q.id))
    .map((state) => ({ state, day: state.dueDay <= today ? tomorrow : state.dueDay }))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : earliest(a.state, b.state)));
  return rest[0] ?? null;
}

/** The newest mark across a school's questions. */
export function lastMark(states: QuestionState[]): RecallEvent | undefined {
  return states.flatMap((s) => s.marks).sort(byTime).at(-1);
}

/** A school's standing (T154), from its newest mark: got it → kept; partly or not yet → fading; never marked → not
 * asked yet. So a school asked before and never kept is fading, never "not asked yet". */
export function standingOf(states: QuestionState[]): Standing {
  const last = lastMark(states);
  return !last ? "not-asked" : last.mark === "got" ? "kept" : "fading";
}

/** The newest "got it" for a school, for "recalled Tuesday". */
export function lastRecalled(states: QuestionState[]): string | undefined {
  return states.flatMap((s) => s.marks).filter((e) => e.mark === "got").sort(byTime).at(-1)?.at;
}

/** When a school was first opened, per "field:school": its earliest school visit, else its progress entry's time. */
export function firstOpened(
  field: string,
  visits: { kind: string; id: string; at: string }[],
  progress: Record<string, { at: string }> = {},
): Record<string, string> {
  const seen: Record<string, string> = {};
  for (const v of visits) {
    if (v.kind !== "school" || typeof v.at !== "string") continue;
    if (!seen[v.id] || v.at < seen[v.id]) seen[v.id] = v.at;
  }
  // progress keeps only the latest touch, so it counts only for a school with no visit on record
  for (const [id, e] of Object.entries(progress)) if (!seen[id] && typeof e?.at === "string") seen[id] = e.at;
  return Object.fromEntries(Object.entries(seen).map(([id, at]) => [`${field}:${id}`, at]));
}

// ---------- the thread's time phrases ----------

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayParts = (day: string) => day.split("-").map(Number);

/** "back today", "back tomorrow", "back in 5 days" (T157: a count of days, never a weekday). */
export function backIn(dueDay: string, now: Date): string {
  const n = daysBetween(localDay(now), dueDay);
  return n <= 0 ? "back today" : n === 1 ? "back tomorrow" : `back in ${n} days`;
}

/** "recalled today", "recalled yesterday", "recalled Tuesday" within the week, "recalled 3 Dec" before that (the year
 * added when it isn't this one). */
export function recalledWhen(at: string, now: Date): string {
  const day = localDay(at);
  const n = daysBetween(day, localDay(now));
  if (n <= 0) return "recalled today";
  if (n === 1) return "recalled yesterday";
  const [y, m, d] = dayParts(day);
  if (n < 7) return `recalled ${WEEKDAYS[new Date(y, m - 1, d).getDay()]}`;
  return `recalled ${d} ${MONTHS[m - 1]}${y !== now.getFullYear() ? ` ${y}` : ""}`;
}

/** "asks about Techno today", "… tomorrow", "… in 3 days". */
export function asksAbout(name: string, day: string, now: Date): string {
  const n = daysBetween(localDay(now), day);
  return `asks about ${name} ${n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}`;
}

// ---------- today's thread (the panel) ----------

/** Today's questions in the order they were asked: those already marked or put off today first, then the ones still
 * to ask, at most PER_DAY in all. Stays the same all day, so a row's question doesn't change under you. */
export function todaysQuestions(states: QuestionState[], events: RecallEvent[], now: Date): QuestionState[] {
  const today = localDay(now);
  const byId = new Map(states.map((s) => [s.q.id, s]));
  const handled: QuestionState[] = [];
  for (const e of [...events].sort(byTime)) {
    const s = localDay(e.at) === today ? byId.get(e.q) : undefined;
    if (s && !handled.includes(s)) handled.push(s);
  }
  return [...handled, ...dueToday(states, events, now)];
}

/** The newest thing done to a question today (a mark or "skip"), if anything. */
export function todayMark(qid: string, events: RecallEvent[], now: Date): RecallEvent["mark"] | undefined {
  const today = localDay(now);
  return events.filter((e) => e.q === qid && localDay(e.at) === today).sort(byTime).at(-1)?.mark;
}

/** Where a school shows in the thread today. While one of today's questions is about it and hasn't been kept (still to
 * ask, put off, partly, not yet) it sits under Fading with its question; otherwise its standing (T154). */
export function shownStanding(states: QuestionState[], today: QuestionState | undefined, events: RecallEvent[], now: Date): Standing {
  if (today && todayMark(today.q.id, events, now) !== "got") return "fading";
  return standingOf(states);
}

/** A school's next turn after today: its earliest question's day, and anything already waiting counts as tomorrow. */
export function nextTurn(states: QuestionState[], now: Date): string | undefined {
  const today = localDay(now);
  const day = states.map((s) => s.dueDay).sort()[0];
  return day === undefined ? undefined : day <= today ? addDays(today, 1) : day;
}

/** "today", "yesterday", "on Tuesday" within the week, "a week ago", then "12 days ago" (for "opened …"). */
export function openedWhen(at: string, now: Date): string {
  const day = localDay(at);
  const n = daysBetween(day, localDay(now));
  if (n <= 0) return "today";
  if (n === 1) return "yesterday";
  if (n < 7) { const [y, m, d] = dayParts(day); return `on ${WEEKDAYS[new Date(y, m - 1, d).getDay()]}`; }
  if (n === 7) return "a week ago";
  return `${n} days ago`;
}
