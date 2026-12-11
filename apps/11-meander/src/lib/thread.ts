// Your thread (T11 Strand ledger, L75–L76): every school you've opened, in every topic, sorted into Fading, Still with
// you and Not asked yet, with today's (at most two) questions on their rows. Built from the question bank and the
// spacing rules; nothing here reads storage, so the panel and its test data share it.
import { getField, type FieldId } from "./content";
import { QUESTION_BANK, forReader, questionById, type RecallQuestion } from "./recall-questions";
import {
  lastRecalled, nextTurn, scheduleAll, standingOf, todayMark, todaysQuestions,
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
  /** Its next turn after today ("YYYY-MM-DD"). */
  nextDay?: string;
};

export type Thread = {
  entries: ThreadEntry[];
  groups: { st: Standing; es: ThreadEntry[] }[];
  /** Today's questions in order, the ones still to ask and the ones done. */
  today: TodayQ[];
  /** The next school the thread will ask about, and when (for "The thread asks about Techno tomorrow."). */
  next?: { name: string; day: string };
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
      standing: standingOf(qs), today: t, lastGot: lastRecalled(qs), nextDay: nextTurn(qs, now),
    });
  }
  const newest = (a: ThreadEntry, b: ThreadEntry) => (a.openedAt < b.openedAt ? 1 : a.openedAt > b.openedAt ? -1 : 0);
  const gotFirst = (a: ThreadEntry, b: ThreadEntry) => ((a.lastGot ?? "") < (b.lastGot ?? "") ? 1 : (a.lastGot ?? "") > (b.lastGot ?? "") ? -1 : newest(a, b));
  // today's questions go to the top of their group, in the order they're asked (L173); then each group's own order
  const todayIndex = (e: ThreadEntry) => (e.today ? today.indexOf(e.today) : Infinity);
  const first = (rest: (a: ThreadEntry, b: ThreadEntry) => number) => (a: ThreadEntry, b: ThreadEntry) =>
    todayIndex(a) === todayIndex(b) ? rest(a, b) : todayIndex(a) < todayIndex(b) ? -1 : 1;
  const sorters: Record<Standing, (a: ThreadEntry, b: ThreadEntry) => number> = {
    fading: first(newest),
    // a school just recalled goes first in Still with you (L76): its "got it" is the newest
    kept: first(gotFirst),
    "not-asked": first(newest),
  };
  // the group holding the question still to ask leads the panel, so it is the first thing you meet
  const lead = today.find((t) => !t.done);
  const leadSt = lead ? entries.find((e) => e.today === lead)?.standing : undefined;
  const order = leadSt ? [leadSt, ...ORDER.filter((st) => st !== leadSt)] : ORDER;
  const groups = order.map((st) => ({ st, es: entries.filter((e) => e.standing === st).sort(sorters[st]) })).filter((g) => g.es.length);

  // The next ask after today's: the earliest school's next turn, today's open questions left out.
  let next: Thread["next"];
  for (const e of entries) {
    if (e.today && !e.today.done) continue;
    if (e.nextDay && (!next || e.nextDay < next.day)) next = { name: e.name, day: e.nextDay };
  }
  return { entries, groups, today, next, anyKept: entries.some((e) => !!e.lastGot), doneToday: today.length > 0 && today.every((t) => !!t.done) };
}
