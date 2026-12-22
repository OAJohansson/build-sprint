// Your thread (T11 Strand ledger, L75–L76): every school you've opened, in every topic, sorted into Fading, Still with
// you and Not asked yet, with today's (at most two) questions on their rows. Built from the question bank and the
// spacing rules; nothing here reads storage, so the panel and its test data share it.
import { getField, type FieldId } from "./content";
import { QUESTION_BANK, forReader, questionById, type RecallQuestion } from "./recall-questions";
import {
  lastRecalled, nextAsk, scheduleAll, standingOf, todayMark, todaysQuestions, upcoming,
  type QuestionState, type RecallEvent, type Standing,
} from "./recall";

export type ThreadInput = {
  /** "field:school" → when it was first opened. */
  opened: Record<string, string>;
  /** "field:school" → the ideas (themes) opened, in the order first opened. */
  ideas: Record<string, string[]>;
  events: RecallEvent[];
  now: Date;
};

export type TodayQ = {
  state: QuestionState;
  /** The question as this reader gets it (a music hallmark they opened, `forReader`). */
  q: RecallQuestion;
  /** What was done to it today: a mark or "skip"; undefined while it is still to ask. */
  done?: RecallEvent["mark"];
};

export type ThreadEntry = {
  key: string;
  field: FieldId;
  id: string;
  name: string;
  topic: string;
  openedAt: string;
  states: QuestionState[];
  standing: Standing;
  today?: TodayQ;
  /** The newest "got it", for ordering Still with you (a school just recalled goes first, L76). */
  lastGot?: string;
  /** When the thread will next ask about it after today ("YYYY-MM-DD"), by the pick rule's forecast (`upcoming`). */
  nextDay?: string;
};

export type Thread = {
  entries: ThreadEntry[];
  groups: { st: Standing; es: ThreadEntry[] }[];
  /** Today's questions in order, the ones still to ask and the ones done. */
  today: TodayQ[];
  /** The next school the thread will ask about, and when (for "The thread asks about Techno tomorrow."). */
  next?: { name: string; day: string; schools: number };
  anyKept: boolean;
  /** Every one of today's questions is marked or put off (and there was at least one). */
  doneToday: boolean;
};

const ORDER: Standing[] = ["fading", "kept", "not-asked"];

export function buildThread({ opened, ideas, events, now }: ThreadInput): Thread {
  const states = scheduleAll(QUESTION_BANK, opened, events);
  const todays = todaysQuestions(states, events, now);
  const today: TodayQ[] = todays.map((state) => {
    const base = questionById(state.q.id)!;
    return { state, q: forReader(base, ideas[`${base.field}:${base.school}`]), done: todayMark(state.q.id, events, now) };
  });
  const bySchool = new Map<string, QuestionState[]>();
  for (const s of states) {
    const k = `${s.q.field}:${s.q.school}`;
    bySchool.set(k, [...(bySchool.get(k) ?? []), s]);
  }
  // when the same rule that picks today's two will next ask each school (T184), so a row's "asks again" comes true
  const ahead = upcoming(states, now);
  const entries: ThreadEntry[] = [];
  for (const [key, at] of Object.entries(opened)) {
    const [fieldId, id] = key.split(":") as [FieldId, string];
    const f = getField(fieldId);
    const school = f.getSchool(id);
    if (!school) continue; // a school the content no longer has drops out quietly
    const qs = bySchool.get(key) ?? [];
    const t = today.find((x) => x.q.field === fieldId && x.q.school === id);
    entries.push({
      key, field: fieldId, id, name: f.nameOf(school), topic: f.words.field, openedAt: at, states: qs,
      standing: standingOf(qs), today: t, lastGot: lastRecalled(qs), nextDay: ahead.get(key),
    });
  }
  const newest = (a: ThreadEntry, b: ThreadEntry) => (a.openedAt < b.openedAt ? 1 : a.openedAt > b.openedAt ? -1 : 0);
  const gotFirst = (a: ThreadEntry, b: ThreadEntry) => ((a.lastGot ?? "") < (b.lastGot ?? "") ? 1 : (a.lastGot ?? "") > (b.lastGot ?? "") ? -1 : newest(a, b));
  // today's questions first within their group, in the order they're asked; the groups keep one fixed order (L174)
  const todayIndex = (e: ThreadEntry) => (e.today ? today.indexOf(e.today) : Infinity);
  const first = (rest: (a: ThreadEntry, b: ThreadEntry) => number) => (a: ThreadEntry, b: ThreadEntry) =>
    todayIndex(a) === todayIndex(b) ? rest(a, b) : todayIndex(a) < todayIndex(b) ? -1 : 1;
  const sorters: Record<Standing, (a: ThreadEntry, b: ThreadEntry) => number> = {
    fading: first(newest),
    // a school just recalled goes first in Still with you (L76): its "got it" is the newest
    kept: first(gotFirst),
    "not-asked": first(newest),
  };
  const groups = ORDER.map((st) => ({ st, es: entries.filter((e) => e.standing === st).sort(sorters[st]) })).filter((g) => g.es.length);

  // The next ask after today's, by the rule itself (T184): the school tomorrow's pick really starts with.
  const n = nextAsk(states, events, now);
  const nf = n ? getField(n.state.q.field as FieldId) : undefined;
  const ns = n && nf ? nf.getSchool(n.state.q.school) : undefined;
  const next: Thread["next"] = n && nf && ns ? { name: nf.nameOf(ns), day: n.day, schools: n.schools } : undefined;
  return { entries, groups, today, next, anyKept: entries.some((e) => !!e.lastGot), doneToday: today.length > 0 && today.every((t) => !!t.done) };
}
