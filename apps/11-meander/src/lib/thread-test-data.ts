// Test data for Your thread, development only (`pnpm dev`; ignored in a production build), so graders never touch the
// owner's keys:
//   ?tdata=week   a week of exploring across both topics: 4 kept, 1 fading, 3 not asked yet, 2 questions due
//   ?tdata=one    one genre opened yesterday, nothing due yet
//   ?tdata=many   every school in both topics opened over six weeks, a third kept (the long-list worst case)
//   ?tdata=empty  nothing opened
//   ?tdays=3      pretend 3 days have passed (with or without tdata; without it, the schools you opened on this dev
//                 server are used)
//   ?treset       forget the marks made in test mode
// In test mode marks go to `11-meander:test:recall:<tdata>`, never to the real `11-meander:recall`.
import { getField, FIELD_IDS, type FieldId } from "./content";
import type { RecallEvent } from "./recall";

export type TestData = { opened: Record<string, string>; ideas: Record<string, string[]>; events: RecallEvent[] };

const DAY = 864e5;
const ago = (now: Date, days: number, h: number, m = 0) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, h, m);
  return d.toISOString();
};
const themes = (field: FieldId, id: string, n: number) => (getField(field).getSchool(id)?.themes ?? []).slice(0, n).map((t) => t.name);

/** The prototype's week (thread-proto.ts), relative to now instead of a fixed date. */
function week(now: Date): TestData {
  const opened: [FieldId, string, number, number, number][] = [
    ["philosophy", "stoicism", 9, 20, 5],
    ["philosophy", "existentialism", 8, 21, 3],
    ["music", "disco", 7, 19, 4],
    ["philosophy", "phenomenology", 6, 8, 2],
    ["music", "house-music", 5, 22, 5],
    ["philosophy", "buddhist-philosophy", 3, 7, 1],
    ["music", "funk", 2, 20, 2],
    ["music", "techno", 1, 23, 1],
  ];
  const o: Record<string, string> = {}, ideas: Record<string, string[]> = {};
  for (const [f, id, d, h, seen] of opened) { o[`${f}:${id}`] = ago(now, d, h); ideas[`${f}:${id}`] = themes(f, id, seen); }
  const ev = (q: string, d: number, h: number, mark: RecallEvent["mark"]): RecallEvent => ({ q, at: ago(now, d, h), mark });
  return {
    opened: o, ideas,
    events: [
      ev("philosophy:stoicism:link", 7, 20, "got"),
      ev("philosophy:stoicism:link", 2, 21, "got"),
      ev("philosophy:stoicism:idea", 4, 9, "got"),
      ev("philosophy:stoicism:who", 1, 8, "partly"),
      ev("philosophy:existentialism:link", 6, 22, "notyet"),
      ev("philosophy:phenomenology:link", 2, 21, "got"),
      ev("music:house-music:link", 2, 21, "got"),
    ],
  };
}

function many(now: Date): TestData {
  const all = FIELD_IDS.flatMap((f) => getField(f).schools.map((s) => ({ f, id: s.id, n: s.themes.length })));
  const o: Record<string, string> = {}, ideas: Record<string, string[]> = {};
  const events: RecallEvent[] = [];
  all.forEach(({ f, id }, i) => {
    const at = new Date(now.getTime() - (i * 0.5 + 2.5) * DAY);
    o[`${f}:${id}`] = at.toISOString();
    ideas[`${f}:${id}`] = themes(f, id, 1 + (i % 5));
    if (i % 3 === 0) events.push({ q: `${f}:${id}:link`, at: new Date(at.getTime() + 2 * DAY).toISOString(), mark: "got" });
  });
  return { opened: o, ideas, events };
}

export function testData(name: string, now: Date): TestData | null {
  if (name === "week") return week(now);
  if (name === "many") return many(now);
  if (name === "one") return { opened: { "music:techno": ago(now, 1, 23) }, ideas: { "music:techno": themes("music", "techno", 1) }, events: [] };
  if (name === "empty") return { opened: {}, ideas: {}, events: [] };
  return null;
}

export type TestMode = { data: string | null; days: number; reset: boolean };

/** The test switches, read once on load; null outside development or when none is set. */
export const TEST_MODE: TestMode | null = (() => {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") return null;
  const p = new URLSearchParams(window.location.search);
  const data = p.get("tdata");
  const days = Number(p.get("tdays") ?? 0) || 0;
  if (!data && !days && !p.has("treset")) return null;
  return { data, days, reset: p.has("treset") };
})();
