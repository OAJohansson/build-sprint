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

/** The gap a mark sets: got it climbs a step; partly stays on its step but comes back sooner, half that step's gap
 * and at least 2 days (T195), so an honest "partly" changes something; not yet starts over in 2 days. */
export function afterMark(step: number, mark: Mark): { step: number; days: number } {
  if (mark === "notyet") return { step: 0, days: LADDER[0] };
  if (mark === "partly") return { step, days: Math.max(LADDER[0], Math.round(LADDER[step] / 2)) };
  const next = Math.min(step + 1, LADDER.length - 1);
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
const schoolOf = (s: QuestionState) => `${s.q.field}:${s.q.school}`;

/** Schools whose newest mark is partly or not yet: their questions go first (T184). */
function fadingSchools(states: QuestionState[]): Set<string> {
  const last = new Map<string, RecallEvent>();
  for (const s of states) for (const m of s.marks) {
    const k = schoolOf(s), l = last.get(k);
    if (!l || m.at > l.at) last.set(k, m);
  }
  return new Set([...last].filter(([, m]) => m.mark !== "got").map(([k]) => k));
}

/** The pick (T151, T184): questions from Fading schools first, then the longest waiting; never two about one school
 * on a day; another topic only breaks a tie between equally old questions (L71), so mixing never pushes an older
 * question out. */
function pick(waiting: QuestionState[], fading: Set<string>, usedSchools: Set<string>, usedFields: Set<string>, slots: number): QuestionState[] {
  const rank = (s: QuestionState) => (fading.has(schoolOf(s)) ? 0 : 1);
  const queue = [...waiting].sort((a, b) => rank(a) - rank(b) || earliest(a, b));
  const picks: QuestionState[] = [];
  while (slots > 0) {
    const free = queue.filter((s) => !picks.includes(s) && !usedSchools.has(schoolOf(s)));
    const head = free[0];
    if (!head) break;
    const tie = free.filter((s) => rank(s) === rank(head) && s.dueDay === head.dueDay);
    const next = tie.find((s) => !usedFields.has(s.q.field)) ?? head;
    picks.push(next);
    usedSchools.add(schoolOf(next));
    usedFields.add(next.q.field);
    slots--;
  }
  return picks;
}

/** Today's questions (T151, T184): at most PER_DAY a day, counting what was already marked or put off today. Fading
 * schools first, then the longest waiting; after weeks away it is still only two, and the rest just wait. Stable
 * through the day: marking or skipping one never brings in a new one. */
export function dueToday(states: QuestionState[], events: RecallEvent[], now: Date, max = PER_DAY): QuestionState[] {
  const today = localDay(now);
  const handled = new Set(events.filter((e) => localDay(e.at) === today).map((e) => e.q));
  const usedSchools = new Set<string>();
  const usedFields = new Set<string>();
  for (const s of states) if (handled.has(s.q.id)) { usedSchools.add(schoolOf(s)); usedFields.add(s.q.field); }
  const waiting = states.filter((s) => s.dueDay <= today && !handled.has(s.q.id));
  return pick(waiting, fadingSchools(states), usedSchools, usedFields, max - handled.size);
}

/** When the rule will next ask each school after today, if the reader answers each day's two (a forecast: tomorrow's
 * is exact, later days assume the days before were answered). "field:school" → "YYYY-MM-DD", up to `horizon` days. */
export function upcoming(states: QuestionState[], now: Date, horizon = 60): Map<string, string> {
  const out = new Map<string, string>();
  const fading = fadingSchools(states);
  const done = new Set<string>();
  const today = localDay(now);
  for (let i = 1; i <= horizon; i++) {
    const day = addDays(today, i);
    const waiting = states.filter((s) => s.dueDay <= day && !done.has(s.q.id));
    for (const s of pick(waiting, fading, new Set(), new Set(), PER_DAY)) {
      done.add(s.q.id);
      if (!out.has(schoolOf(s))) out.set(schoolOf(s), day);
    }
  }
  return out;
}

/** The next ask after today's, by the same rule as `dueToday` (T184): the first school the thread will really ask, so
 * "The thread asks about Stoicism tomorrow" comes true. Today's events count as handled. */
export function nextAsk(states: QuestionState[], events: RecallEvent[], now: Date): { state: QuestionState; day: string; schools: number } | null {
  const today = localDay(now);
  for (let i = 1; i <= 60; i++) {
    const day = addDays(today, i);
    const [y, m, d] = day.split("-").map(Number);
    const due = dueToday(states, events, new Date(y, m - 1, d, 12));
    // `schools`: how many that day's pick asks about (each of the day's questions is from a different school)
    if (due.length) return { state: due[0], day, schools: new Set(due.map(schoolOf)).size };
  }
  return null;
}

/** The newest mark across a school's questions. */
export function lastMark(states: QuestionState[]): RecallEvent | undefined {
  return states.flatMap((s) => s.marks).sort(byTime).at(-1);
}

/** A school's standing (T154, L173), from its newest mark: got it → kept; partly or not yet → fading; never marked →
 * not asked yet. It is also where the school sits while today's question about it is asked: a first ask stays under Not
 * asked yet, a kept school's next question under Still with you; only partly or not yet make a school Fading. */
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

/** The thread's closing line: "The thread asks about Techno tomorrow." When tomorrow's pick asks about more than one
 * school, naming only the first would tell half of it, so it says "The thread asks again tomorrow." */
export function closingLine(next: { name: string; day: string; schools?: number } | undefined, now: Date): string {
  if (!next) return "";
  if ((next.schools ?? 1) > 1 && daysBetween(localDay(now), next.day) === 1) return "The thread asks again tomorrow.";
  return `The thread ${asksAbout(next.name, next.day, now)}.`;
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

/** "asks again today", "asks again tomorrow", "asks again in 5 days": whose turn it is, said one way on every waiting
 * row (Y5). */
export function asksAgain(day: string, now: Date): string {
  return `asks again ${inDays(day, now)}`;
}

/** "today", "tomorrow", "in 5 days" (for "this one again in 5 days", T185). */
export function inDays(day: string, now: Date): string {
  const n = daysBetween(localDay(now), day);
  return n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
}
