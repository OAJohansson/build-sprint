import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addDays, asksAbout, backIn, closingLine, dueToday, firstOpened, nextAsk, nextTurn, openedWhen, recalledWhen, scheduleAll, scheduleOf, asksAgain, inDays, upcoming, afterMark,
  standingOf, todayMark, todaysQuestions,
  type QuestionRef, type RecallEvent,
} from "./recall";
import { QUESTION_BANK } from "./recall-questions";

// Local-time timestamps, so the tests hold in any time zone.
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).toISOString();
const q = (field: string, school: string, order: number): QuestionRef =>
  ({ id: `${field}:${school}:${["link", "idea", "who"][order]}`, field, school, order });
const ev = (qid: string, iso: string, mark: RecallEvent["mark"]): RecallEvent => ({ q: qid, at: iso, mark });

describe("recall spacing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 18, 30)); // Thu 10 Dec 2026, 18:30 local
  });
  afterEach(() => vi.useRealTimers());

  it("normal case: due 2 days after opening, got it climbs 5 → 14 → 30, then stays", () => {
    const link = q("music", "disco", 0);
    expect(scheduleOf(link, at(2026, 12, 1, 20), []).dueDay).toBe("2026-12-03");
    const marks = [ev(link.id, at(2026, 12, 3), "got")];
    expect(scheduleOf(link, at(2026, 12, 1, 20), marks)).toMatchObject({ step: 1, dueDay: "2026-12-08" });
    marks.push(ev(link.id, at(2026, 12, 8), "got"));
    expect(scheduleOf(link, at(2026, 12, 1, 20), marks)).toMatchObject({ step: 2, dueDay: "2026-12-22" });
    marks.push(ev(link.id, at(2026, 12, 22), "got"), ev(link.id, at(2027, 1, 21), "got"));
    expect(scheduleOf(link, at(2026, 12, 1, 20), marks)).toMatchObject({ step: 3, dueDay: "2027-02-20" });
  });

  it("a school's idea and thinker questions come due 3 and 6 days after its link question", () => {
    const opened = at(2026, 12, 1);
    expect([0, 1, 2].map((o) => scheduleOf(q("philosophy", "stoicism", o), opened, []).dueDay))
      .toEqual(["2026-12-03", "2026-12-06", "2026-12-09"]);
  });

  it("partly keeps the step but comes back in half its gap, at least 2 days (T195); not yet comes back in 2 days; not yet then got it starts the climb again", () => {
    const link = q("philosophy", "stoicism", 0);
    const opened = at(2026, 11, 20);
    const climbed = [ev(link.id, at(2026, 11, 22), "got"), ev(link.id, at(2026, 11, 27), "got")]; // step 2 (14 days)
    expect(scheduleOf(link, opened, [...climbed, ev(link.id, at(2026, 12, 11), "partly")])).toMatchObject({ step: 2, dueDay: "2026-12-18" });
    // always sooner than got it would be: step 0 → 2 days (got: 5), step 1 → 3 days (got: 14), step 3 → 15 (got: 30)
    expect([0, 1, 3].map((st) => [afterMark(st, "partly").days, afterMark(st, "got").days])).toEqual([[2, 5], [3, 14], [15, 30]]);
    const notYet = [...climbed, ev(link.id, at(2026, 12, 11), "notyet")];
    expect(scheduleOf(link, opened, notYet)).toMatchObject({ step: 0, dueDay: "2026-12-13" });
    expect(scheduleOf(link, opened, [...notYet, ev(link.id, at(2026, 12, 13), "got")])).toMatchObject({ step: 1, dueDay: "2026-12-18" });
  });

  it("midnight: opened at 23:59 is due two calendar days on, at 00:00", () => {
    const link = q("music", "techno", 0);
    const s = scheduleOf(link, at(2026, 12, 8, 23, 59), []);
    expect(s.dueDay).toBe("2026-12-10");
    expect(dueToday([s], [], new Date(2026, 11, 9, 23, 59))).toHaveLength(0);
    expect(dueToday([s], [], new Date(2026, 11, 10, 0, 1))).toHaveLength(1);
  });

  it("month and year end: the ladder rolls over the calendar", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-30", 5)).toBe("2027-01-04");
    const link = q("music", "house-music", 0);
    expect(scheduleOf(link, at(2026, 1, 30, 22), [ev(link.id, at(2026, 2, 1, 9), "got")]).dueDay).toBe("2026-02-06");
  });

  it("empty history: nothing opened means nothing scheduled, due or next", () => {
    const states = scheduleAll(QUESTION_BANK, {}, []);
    expect(states).toEqual([]);
    expect(dueToday(states, [], new Date())).toEqual([]);
    expect(nextAsk(states, [], new Date())).toBeNull();
    expect(standingOf([])).toBe("not-asked");
  });

  it("weeks away: still only 2, from different schools and topics, and the rest wait for tomorrow", () => {
    const opened = Object.fromEntries(
      ["philosophy:stoicism", "philosophy:existentialism", "philosophy:phenomenology", "music:disco", "music:funk"].map((k) => [k, at(2026, 10, 1)]),
    );
    const states = scheduleAll(QUESTION_BANK, opened, []);
    expect(states).toHaveLength(15);
    const now = new Date(2026, 11, 10, 18, 30); // nine weeks later: all 15 are past their day
    const today = dueToday(states, [], now);
    expect(today).toHaveLength(2);
    expect(new Set(today.map((s) => s.q.school)).size).toBe(2);
    expect(new Set(today.map((s) => s.q.field)).size).toBe(2);
    expect(today.every((s) => s.q.order === 0)).toBe(true); // link questions came due first
    expect(nextAsk(states, [], now)?.day).toBe("2026-12-11");
  });

  it("today's two stay put: marking or skipping one never brings in a third", () => {
    const opened = { "philosophy:stoicism": at(2026, 12, 1), "music:disco": at(2026, 12, 1), "music:funk": at(2026, 12, 1) };
    const now = new Date(2026, 11, 10, 18, 30);
    const first = dueToday(scheduleAll(QUESTION_BANK, opened, []), [], now);
    expect(first).toHaveLength(2);
    const events = [ev(first[0].q.id, at(2026, 12, 10, 18, 31), "got")];
    const after = dueToday(scheduleAll(QUESTION_BANK, opened, events), events, now);
    expect(after.map((s) => s.q.id)).toEqual([first[1].q.id]);
    events.push(ev(first[1].q.id, at(2026, 12, 10, 18, 32), "skip"));
    expect(dueToday(scheduleAll(QUESTION_BANK, opened, events), events, now)).toEqual([]);
    // a skip leaves the schedule alone: tomorrow it is due again
    const tomorrow = new Date(2026, 11, 11, 9);
    expect(dueToday(scheduleAll(QUESTION_BANK, opened, events), events, tomorrow).map((s) => s.q.id)).toContain(first[1].q.id);
  });

  it("fair pick (T184): a Fading question goes before other due ones, even older; the school promised is asked the next day", () => {
    // Disco and Funk opened in November, so their questions have waited longest; Stoicism's link was "not yet" on 8 Dec
    const opened = { "philosophy:stoicism": at(2026, 12, 5), "music:disco": at(2026, 11, 20), "music:funk": at(2026, 11, 21) };
    const stoic = q("philosophy", "stoicism", 0);
    const events = [ev(stoic.id, at(2026, 12, 8), "notyet")];
    const now = new Date(2026, 11, 10, 18, 30);
    const states = scheduleAll(QUESTION_BANK, opened, events);
    const today = dueToday(states, events, now);
    expect(today[0].q.school).toBe("stoicism"); // a Fading school first (its longest-waiting question), before newer due ones
    expect(today).toHaveLength(2);
    // put both off today: the closing line names a school, and tomorrow's pick really starts with it
    const later = [...events, ...today.map((s, i) => ev(s.q.id, at(2026, 12, 10, 18, 31 + i), "skip"))];
    const after = scheduleAll(QUESTION_BANK, opened, later);
    const promised = nextAsk(after, later, now)!;
    expect(promised.day).toBe("2026-12-11");
    const tomorrow = dueToday(after, later, new Date(2026, 11, 11, 9));
    expect(tomorrow[0].q.id).toBe(promised.state.q.id);
    expect(promised.state.q.school).toBe("stoicism");
    // tomorrow asks about two schools, so the closing line names neither
    expect(promised.schools).toBe(2);
    expect(closingLine({ name: "Stoicism", ...promised }, now)).toBe("The thread asks again tomorrow.");
    // and the forecast agrees for the school after it
    const up = upcoming(after, now);
    expect(up.get("philosophy:stoicism")).toBe("2026-12-11");
    expect(up.get(`${tomorrow[1].q.field}:${tomorrow[1].q.school}`)).toBe("2026-12-11");
  });

  it("standing: kept after got it; partly or not yet is fading; never asked is not asked yet", () => {
    const link = q("music", "disco", 0);
    const idea = q("music", "disco", 1);
    const opened = at(2026, 12, 1);
    const st = (events: RecallEvent[]) => standingOf([scheduleOf(link, opened, events), scheduleOf(idea, opened, events)]);
    expect(st([])).toBe("not-asked");
    expect(st([ev(link.id, at(2026, 12, 3), "skip")])).toBe("not-asked");
    expect(st([ev(link.id, at(2026, 12, 3), "notyet")])).toBe("fading");
    expect(st([ev(link.id, at(2026, 12, 3), "partly")])).toBe("fading");
    expect(st([ev(link.id, at(2026, 12, 3), "notyet"), ev(link.id, at(2026, 12, 5), "got")])).toBe("kept");
    expect(st([ev(link.id, at(2026, 12, 5), "got"), ev(idea.id, at(2026, 12, 6), "partly")])).toBe("fading");
  });

  it("first opened: the earliest school visit, else the progress entry", () => {
    const visits = [
      { kind: "school", id: "disco", at: at(2026, 12, 5) },
      { kind: "school", id: "disco", at: at(2026, 12, 3) },
      { kind: "thinker", id: "giorgio-moroder", at: at(2026, 12, 1) },
    ];
    const progress = { disco: { at: at(2026, 12, 9) }, funk: { at: at(2026, 12, 8) } };
    expect(firstOpened("music", visits, progress)).toEqual({ "music:disco": at(2026, 12, 3), "music:funk": at(2026, 12, 8) });
  });

  it("copy: back in, recalled, asks about", () => {
    const now = new Date(2026, 11, 10, 18, 30); // Thursday
    expect(backIn("2026-12-15", now)).toBe("back in 5 days");
    expect(backIn("2026-12-11", now)).toBe("back tomorrow");
    expect(backIn("2026-12-10", now)).toBe("back today");
    expect(recalledWhen(at(2026, 12, 10, 0, 5), now)).toBe("recalled today");
    expect(recalledWhen(at(2026, 12, 9, 23, 55), now)).toBe("recalled yesterday");
    expect(recalledWhen(at(2026, 12, 8), now)).toBe("recalled Tuesday");
    expect(recalledWhen(at(2026, 11, 30), now)).toBe("recalled 30 Nov");
    expect(recalledWhen(at(2025, 12, 30), now)).toBe("recalled 30 Dec 2025");
    expect(asksAbout("Techno", "2026-12-11", now)).toBe("asks about Techno tomorrow");
    expect(asksAbout("Techno", "2026-12-13", now)).toBe("asks about Techno in 3 days");
    expect(closingLine({ name: "Techno", day: "2026-12-11", schools: 1 }, now)).toBe("The thread asks about Techno tomorrow.");
    expect(closingLine({ name: "Techno", day: "2026-12-11", schools: 2 }, now)).toBe("The thread asks again tomorrow.");
    expect(closingLine({ name: "Techno", day: "2026-12-13", schools: 2 }, now)).toBe("The thread asks about Techno in 3 days.");
    expect(closingLine(undefined, now)).toBe("");
  });
});


describe("today's thread", () => {
  const opened = { "philosophy:stoicism": at(2026, 12, 1), "music:disco": at(2026, 12, 1), "music:funk": at(2026, 12, 1) };
  const now = new Date(2026, 11, 10, 18, 30);

  it("today's questions keep their order after a mark, and the marked one shows its mark", () => {
    const before = todaysQuestions(scheduleAll(QUESTION_BANK, opened, []), [], now).map((s) => s.q.id);
    expect(before).toHaveLength(2);
    const events = [ev(before[1], at(2026, 12, 10, 18, 31), "got")];
    const states = scheduleAll(QUESTION_BANK, opened, events);
    expect(todaysQuestions(states, events, now).map((s) => s.q.id)).toEqual([before[1], before[0]]);
    expect(todayMark(before[1], events, now)).toBe("got");
    expect(todayMark(before[1], events, new Date(2026, 11, 11, 0, 1))).toBeUndefined(); // midnight: a new day
  });

  it("standing while asked (L173): a first ask stays not asked yet; a kept school stays kept; partly or not yet fade", () => {
    const link = q("music", "disco", 0);
    const idea = q("music", "disco", 1);
    const o = at(2026, 12, 1);
    const st = (events: RecallEvent[]) => standingOf([scheduleOf(link, o, events), scheduleOf(idea, o, events)]);
    expect(st([])).toBe("not-asked"); // its first question is due today
    expect(st([ev(link.id, at(2026, 12, 10, 18, 31), "skip")])).toBe("not-asked");
    expect(st([ev(link.id, at(2026, 12, 3), "got")])).toBe("kept"); // its idea question is asked next, still kept
    expect(st([ev(link.id, at(2026, 12, 3), "got"), ev(idea.id, at(2026, 12, 10, 18, 31), "notyet")])).toBe("fading");
  });

  it("asks again: today, tomorrow, in N days, across midnight", () => {
    expect(asksAgain("2026-12-10", now)).toBe("asks again today");
    expect(asksAgain("2026-12-11", new Date(2026, 11, 10, 23, 59))).toBe("asks again tomorrow");
    expect(asksAgain("2026-12-11", new Date(2026, 11, 11, 0, 1))).toBe("asks again today");
    expect(asksAgain("2026-12-15", now)).toBe("asks again in 5 days");
    expect(inDays("2026-12-15", now)).toBe("in 5 days");
  });

  it("next turn: waiting counts as tomorrow, across a month end", () => {
    const link = q("music", "disco", 0);
    expect(nextTurn([scheduleOf(link, at(2026, 11, 20), [])], new Date(2026, 10, 30, 22))).toBe("2026-12-01");
    expect(nextTurn([scheduleOf(link, at(2026, 11, 29), [])], new Date(2026, 10, 30, 22))).toBe("2026-12-01");
    expect(nextTurn([], now)).toBeUndefined();
  });

  it("opened when", () => {
    expect(openedWhen(at(2026, 12, 10, 0, 1), now)).toBe("today");
    expect(openedWhen(at(2026, 12, 9, 23, 59), now)).toBe("yesterday");
    expect(openedWhen(at(2026, 12, 7), now)).toBe("on Monday");
    expect(openedWhen(at(2026, 12, 3), now)).toBe("a week ago");
    expect(openedWhen(at(2026, 11, 28), now)).toBe("12 days ago");
  });
});
