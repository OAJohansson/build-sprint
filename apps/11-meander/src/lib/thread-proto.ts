"use client";

// Your thread design directions (L70–L74): the data behind `?thread=t1..t11`. A fake week of exploring across
// philosophy and music, recall questions made only from graded content (links, ideas, thinkers of schools you opened),
// and the spacing ladder (2 → 5 → 14 → 30 days, "not yet" back in 2).
// shortcut: prototype only, a fixed "now" and a hard-coded week so a fresh install shows a realistic thread; the real
// build reads progress from storage and moves the ladder into a tested plain function in src/lib.
import { useCallback, useEffect, useMemo, useState } from "react";
import { firstSentence, getField, splitName, type FieldId, type Source } from "./content";
import { useLocalStorage } from "./use-local-storage";

export type ThreadVariant = "t1" | "t2" | "t3" | "t4" | "t5" | "t6" | "t7" | "t8" | "t9" | "t10" | "t11";
export const VARIANTS: { id: ThreadVariant; name: string }[] = [
  { id: "t1", name: "Panel" },
  { id: "t2", name: "Quiet line" },
  { id: "t3", name: "Edge card" },
  { id: "t4", name: "Rings" },
  { id: "t5", name: "Page" },
  { id: "t6", name: "Strand" },
  { id: "t7", name: "Timeline" },
  { id: "t8", name: "Deck" },
  { id: "t9", name: "Talk" },
  { id: "t10", name: "Ledger" },
  { id: "t11", name: "Strand ledger" },
];
const isVariant = (v: unknown): v is ThreadVariant => VARIANTS.some((x) => x.id === v);

/** `?thread=t1..t11` turns the prototype on; otherwise today's panel. */
export function useThreadVariant(): [ThreadVariant | null, (v: ThreadVariant) => void] {
  const [v, setV] = useState<ThreadVariant | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("thread");
    const id = requestAnimationFrame(() => setV(isVariant(q) ? q : null));
    const on = () => { const n = new URLSearchParams(window.location.search).get("thread"); setV(isVariant(n) ? n : null); };
    window.addEventListener("thread-proto", on);
    return () => { cancelAnimationFrame(id); window.removeEventListener("thread-proto", on); };
  }, []);
  const set = useCallback((n: ThreadVariant) => {
    const url = new URL(window.location.href);
    url.searchParams.set("thread", n);
    history.replaceState(null, "", url);
    window.dispatchEvent(new Event("thread-proto"));
  }, []);
  return [v, set];
}

// ---------- the fake week ----------

/** Thursday evening, nine days after the first school was opened. */
export const NOW = new Date("2026-12-10T18:30:00");
const DAY = 864e5;
export const LADDER = [2, 5, 14, 30];

export type Mark = "got" | "partly" | "notyet";
export type Answer = { q: string; at: string; mark: Mark };

type Opened = { field: FieldId; id: string; at: string; seen: number };
const FULL_WEEK: Opened[] = [
  { field: "philosophy", id: "stoicism", at: "2026-12-01T20:10:00", seen: 5 },
  { field: "philosophy", id: "existentialism", at: "2026-12-02T21:00:00", seen: 3 },
  { field: "music", id: "disco", at: "2026-12-03T19:40:00", seen: 4 },
  { field: "philosophy", id: "phenomenology", at: "2026-12-04T08:15:00", seen: 2 },
  { field: "music", id: "house-music", at: "2026-12-05T22:30:00", seen: 5 },
  { field: "philosophy", id: "buddhist-philosophy", at: "2026-12-07T07:50:00", seen: 1 },
  { field: "music", id: "funk", at: "2026-12-08T20:05:00", seen: 2 },
  { field: "music", id: "techno", at: "2026-12-09T23:10:00", seen: 1 },
];

/** break-ui check: `?tdata=empty` (nothing opened yet), `?tdata=one` (one school, opened yesterday, nothing due), or
 * `?tdata=many` (the worst case: every school in both topics opened over six weeks, longest names included, a third
 * of them kept, so the strand and lists run long and many questions are due at once). */
const PARAMS = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
const DATA = PARAMS?.get("tdata") ?? null;
/** Two open questions for the canvas (round 3), T11 only: `&tentry=line` adds T2's quiet line on the map as a way in
 * (default `none`, the side menu only); `&tfold=fold` folds a long "Not asked yet" after a few rows (default `none`). */
export const T_ENTRY: "none" | "line" = PARAMS?.get("tentry") === "line" ? "line" : "none";
export const T_FOLD: "none" | "fold" = PARAMS?.get("tfold") === "fold" ? "fold" : "none";
const MANY: Opened[] = (["philosophy", "music"] as FieldId[]).flatMap((f) => getField(f).schools.map((s) => ({ field: f, id: s.id })))
  .map((o, i) => ({ ...o, at: new Date(NOW.getTime() - (i * 0.8 + 2.5) * DAY).toISOString(), seen: 1 + (i % 5) }))
  .reverse();
export const WEEK: Opened[] = DATA === "empty" ? [] : DATA === "one" ? [{ ...FULL_WEEK[7] }] : DATA === "many" ? MANY : FULL_WEEK;

/** What happened before "now": four things kept, one partly, one slipped. */
const FULL_HISTORY: Answer[] = [
  { q: "link:stoicism", at: "2026-12-03T20:00:00", mark: "got" },
  { q: "link:stoicism", at: "2026-12-08T21:00:00", mark: "got" },
  { q: "idea:stoicism", at: "2026-12-06T09:00:00", mark: "got" },
  { q: "who:stoicism", at: "2026-12-09T08:30:00", mark: "partly" },
  { q: "link:existentialism", at: "2026-12-04T22:00:00", mark: "notyet" },
  { q: "link:phenomenology", at: "2026-12-08T21:05:00", mark: "got" },
  { q: "link:house-music", at: "2026-12-08T21:10:00", mark: "got" },
];
const HISTORY: Answer[] = DATA === "many"
  ? MANY.filter((_, i) => i % 3 === 0).map((o) => ({ q: `link:${o.id}`, at: new Date(new Date(o.at).getTime() + 2 * DAY).toISOString(), mark: "got" as Mark }))
  : DATA ? [] : FULL_HISTORY;

// ---------- questions, made from graded content only (L72) ----------

export type Question = {
  id: string;
  field: FieldId;
  school: string;
  schoolName: string;
  kind: "from" | "out" | "against" | "idea" | "who";
  ask: string;
  /** The answer as one plain statement ("Stoicism pushed against Aristotle"), for lists of what you kept. */
  fact: string;
  /** The answer, short: names from the content. */
  answer: string[];
  /** Answer items you opened yourself (shown brighter). */
  yours: string[];
  /** One sourced line that explains it. */
  why: string;
  source: { label: string; url: string };
  opened: string;
};

const HOSTS: Record<string, string> = { "en.wikipedia.org": "Wikipedia", "plato.stanford.edu": "Stanford Encyclopedia", "iep.utm.edu": "Internet Encyclopedia of Philosophy" };
function sourceLabel(s: Source | undefined): { label: string; url: string } {
  if (!s) return { label: "", url: "" };
  const u = new URL(s.url);
  const page = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? "").replace(/[_-]/g, " ");
  const title = page.charAt(0).toUpperCase() + page.slice(1);
  return { label: `${HOSTS[u.host] ?? u.host} · ${title}`, url: s.url };
}

const opened = new Set(WEEK.map((w) => w.id));

function questionsFor(o: Opened): Question[] {
  const f = getField(o.field);
  const s = f.getSchool(o.id);
  if (!s) return [];
  const name = f.nameOf(s);
  const short = splitName(s.name).short;
  const music = f.id === "music";
  const base = { field: o.field, school: o.id, schoolName: name, opened: o.at };
  const and = (xs: string[]): string => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const nm = (id: string) => { const x = f.getSchool(id); return x ? f.nameOf(x) : id; };
  const out: Question[] = [];
  const against = f.links.filter((l) => l.to === o.id && (l.type === "against" || l.type === "built-then-against"));
  const from = f.links.filter((l) => l.to === o.id && l.type !== "against");
  const after = f.links.filter((l) => l.from === o.id && l.type !== "against");
  const pick = <T extends { from: string; to: string }>(ls: T[], end: "from" | "to") =>
    [...ls].sort((a, b) => Number(opened.has(b[end])) - Number(opened.has(a[end])));
  if (against.length) {
    const ls = pick(against, "from");
    out.push({ ...base, id: `link:${o.id}`, kind: "against", ask: music ? `What did ${short} react against?` : `What did ${short} push against?`,
      fact: `${short} ${music ? "reacted" : "pushed"} against ${nm(pick(against, "from")[0].from)}`,
      answer: ls.map((l) => nm(l.from)), yours: ls.filter((l) => opened.has(l.from)).map((l) => nm(l.from)),
      why: ls[0].reason ?? "", source: sourceLabel(ls[0].sources[0]) });
  }
  if (from.length) {
    const ls = pick(from, "from").slice(0, 5);
    out.push({ ...base, id: `link:${o.id}`, kind: "from", ask: music ? `Where did ${short} come from?` : `What did ${short} grow out of?`,
      fact: `${short} grew out of ${and(ls.slice(0, 2).map((l) => nm(l.from)))}`,
      answer: ls.map((l) => nm(l.from)), yours: ls.filter((l) => opened.has(l.from)).map((l) => nm(l.from)),
      why: ls[0].reason ?? "", source: sourceLabel(ls[0].sources[0]) });
  }
  if (after.length) {
    const ls = pick(after, "to").slice(0, 5);
    out.push({ ...base, id: `link:${o.id}`, kind: "out", ask: music ? `What grew out of ${short}?` : `What did ${short} lead to?`,
      fact: music ? `${and(ls.slice(0, 2).map((l) => nm(l.to)))} grew out of ${short}` : `${short} led to ${and(ls.slice(0, 2).map((l) => nm(l.to)))}`,
      answer: ls.map((l) => nm(l.to)), yours: ls.filter((l) => opened.has(l.to)).map((l) => nm(l.to)),
      why: ls[0].reason ?? "", source: sourceLabel(ls[0].sources[0]) });
  }
  if (s.themes.length) {
    out.push({ ...base, id: `idea:${o.id}`, kind: "idea", ask: music ? `Name one hallmark of ${short}.` : `Name one of ${short}’s big ideas.`,
      fact: `${music ? "A hallmark" : "A big idea"} of ${short}: ${s.themes[0].name.toLowerCase()}, and ${s.themes.length - 1} more`,
      answer: s.themes.map((t) => t.name), yours: [], why: `${s.themes[0].name}: ${firstSentence(s.themes[0].text)}`, source: sourceLabel(s.themes[0].sources[0]) });
  }
  if (s.thinkers.length) {
    out.push({ ...base, id: `who:${o.id}`, kind: "who", ask: music ? `Name an artist who shaped ${short}.` : `Name a thinker of ${short}.`,
      fact: `${music ? "Artists" : "Thinkers"} of ${short}, like ${and(f.surnames(s.thinkers).slice(0, 2))}`,
      answer: f.surnames(s.thinkers), yours: [], why: f.getThinker(s.thinkers[0])?.summary ? firstSentence(f.getThinker(s.thinkers[0])!.summary) : "",
      source: sourceLabel(f.getThinker(s.thinkers[0])?.sources[0] ?? s.sources[0]) });
  }
  // One link question (the map's own story: pushed against first, else the direction that reaches more of what you
  // opened, ties to "where it came from"), then an idea, then a person: three per school.
  const links = out.filter((q) => q.kind === "against" || q.kind === "from" || q.kind === "out");
  const link = links.find((q) => q.kind === "against") ?? [...links].sort((a, b) => b.yours.length - a.yours.length || (a.kind === "from" ? -1 : 1))[0];
  return [link, ...out.filter((q) => q.kind === "idea" || q.kind === "who")].filter((q): q is Question => !!q);
}

export const QUESTIONS: Question[] = WEEK.flatMap(questionsFor);
const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
export const questionById = (id: string) => byId.get(id);

// ---------- the ladder ----------

export type Sched = { q: Question; due: Date; step: number; last?: Answer; asks: Answer[] };

/** When each question is next due: first 2 days after its school was opened (the school's later questions a few days
 * apart, so one school doesn't arrive all at once); "got it" climbs the ladder, "partly" repeats the step, "not yet"
 * starts again in 2 days. */
export function schedule(answers: Answer[]): Sched[] {
  const perSchool = new Map<string, number>();
  return QUESTIONS.map((q) => {
    const k = perSchool.get(q.school) ?? 0;
    perSchool.set(q.school, k + 1);
    let due = new Date(new Date(q.opened).getTime() + (LADDER[0] + k * 3) * DAY);
    let step = 0;
    const asks = answers.filter((a) => a.q === q.id).sort((a, b) => (a.at < b.at ? -1 : 1));
    for (const a of asks) {
      if (a.mark === "got") step = Math.min(step + 1, LADDER.length - 1);
      else if (a.mark === "notyet") step = 0;
      due = new Date(new Date(a.at).getTime() + (a.mark === "notyet" ? LADDER[0] : LADDER[step]) * DAY);
    }
    return { q, due, step, last: asks[asks.length - 1], asks };
  });
}

export const dayName = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long" });
export const shortDay = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
/** "today", "tomorrow", "on Saturday", "on 24 Dec". */
export function whenBack(d: Date, now = NOW): string {
  const days = Math.round((startOf(d).getTime() - startOf(now).getTime()) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 7) return `on ${dayName(d)}`;
  return `on ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}
export function ago(iso: string, now = NOW): string {
  const days = Math.round((startOf(now).getTime() - startOf(new Date(iso)).getTime()) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return dayName(new Date(iso));
  if (days === 7) return "a week ago";
  return `${days} days ago`;
}
/** "on Tuesday", "a week ago". */
export const openedWhen = (iso: string) => { const a = ago(iso); return /day$/.test(a) && a !== "today" && a !== "yesterday" ? `on ${a}` : a; };
const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export type Entry = {
  field: FieldId; id: string; name: string; at: string; seen: number; total: number;
  qs: Sched[];
  /** Something about it was recalled ("got it") at least 2 days after it was opened. */
  kept: boolean;
  /** One of this visit's questions is about it and not answered yet. */
  due: boolean;
  dueQ?: string;
};

const KEY = "11-meander:thread-proto";
const EMPTY: Answer[] = [];
const EMPTY_IDS: string[] = [];
const VISIT = new Map<ThreadVariant, string[]>();
// A skip lasts for this visit only: clear the skips when the page loads.
if (typeof window !== "undefined") {
  try {
    for (const k of Object.keys(window.localStorage)) if (k.startsWith(KEY) && k.endsWith(":skip")) window.localStorage.removeItem(k);
  } catch {}
}

/** The thread's state for one direction: the fake history plus whatever you marked in this prototype. */
export function useThread(v: ThreadVariant) {
  const [extra, setExtra] = useLocalStorage<Answer[]>(`${KEY}:${v}`, EMPTY);
  const [skippedRaw, setSkipped] = useLocalStorage<string[]>(`${KEY}:${v}:skip`, EMPTY_IDS);
  const skipped = Array.isArray(skippedRaw) ? skippedRaw : EMPTY_IDS;
  const answers = useMemo(() => [...HISTORY, ...(Array.isArray(extra) ? extra : [])], [extra]);
  const sched = useMemo(() => schedule(answers), [answers]);
  const now = NOW;
  const dueAll = useMemo(() => sched.filter((s) => s.due <= now).sort((a, b) => a.due.getTime() - b.due.getTime()), [sched, now]);
  // At most 2 per visit; once answered today they leave the list, and a skip waits for the next visit.
  const answeredToday = useMemo(() => new Set((Array.isArray(extra) ? extra : []).map((a) => a.q)), [extra]);
  // The visit's two are fixed when the page loads, shared by every part of the screen.
  let today = VISIT.get(v);
  if (!today) {
    today = sched.filter((s) => s.due <= now).sort((a, b) => a.due.getTime() - b.due.getTime()).slice(0, 2).map((s) => s.q.id);
    VISIT.set(v, today);
  }
  const visit = today.map((id) => sched.find((s) => s.q.id === id)!).filter(Boolean);
  const open = visit.filter((s) => !answeredToday.has(s.q.id) && !skipped.includes(s.q.id));
  /** This visit's questions still on screen: answered ones stay (showing when they come back), skipped ones go. */
  const shown = visit.filter((s) => !skipped.includes(s.q.id));
  const marked = new Map((Array.isArray(extra) ? extra : []).map((a) => [a.q, a.mark] as const));
  const entries: Entry[] = useMemo(() => WEEK.map((w) => {
    const f = getField(w.field);
    const s = f.getSchool(w.id)!;
    const qs = sched.filter((x) => x.q.school === w.id);
    const dueQ = qs.find((x) => today.includes(x.q.id) && !skipped.includes(x.q.id) && !answeredToday.has(x.q.id))?.q.id;
    return {
      field: w.field, id: w.id, name: f.nameOf(s), at: w.at, seen: w.seen, total: s.themes.length, qs,
      kept: qs.some((x) => x.last?.mark === "got"),
      // only this visit's questions count as due; the rest wait quietly, so a gap never reads as a pile of debt
      due: !!dueQ,
      dueQ,
    };
  }).reverse(), [sched, today, skipped, answeredToday]);
  const mark = useCallback((q: string, m: Mark) => {
    setExtra((p) => [...(Array.isArray(p) ? p : []), { q, at: NOW.toISOString(), mark: m }]);
  }, [setExtra]);
  const skip = useCallback((q: string) => setSkipped((s) => [...(Array.isArray(s) ? s : []), q]), [setSkipped]);
  const reset = useCallback(() => { setExtra([]); setSkipped([]); }, [setExtra, setSkipped]);
  const kept = sched.filter((s) => s.last?.mark === "got");
  // The next ask after this visit: questions already due but not on today's list wait for the next day.
  const tomorrow = new Date(startOf(now).getTime() + DAY + 9 * 36e5);
  const nextDue = sched.filter((s) => !today.includes(s.q.id) || answeredToday.has(s.q.id))
    .map((s) => ({ ...s, due: s.due <= now ? tomorrow : s.due }))
    .sort((a, b) => a.due.getTime() - b.due.getTime())[0];
  return { now, sched, entries, visit, open, shown, marked, skipped, dueAll, mark, skip, reset, kept, nextDue, answers, schedOf: (id: string) => sched.find((s) => s.q.id === id) };
}
export type Thread = ReturnType<typeof useThread>;

/** "Back in 5 days" after a mark. */
export function afterMark(m: Mark, step: number): string {
  if (m === "notyet") return "It comes back in 2 days.";
  const next = m === "got" ? Math.min(step + 1, LADDER.length - 1) : step;
  return `Back in ${LADDER[next]} days.`;
}

export const topicName = (f: FieldId) => getField(f).words.field;
