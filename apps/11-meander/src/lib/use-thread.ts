"use client";

// Your thread's live state: the bank, the spacing rules and the reader's marks, from storage (or, in development, from
// test data; see thread-test-data.ts). The panel renders from it.
import { useCallback, useMemo, useState } from "react";
import { buildThread } from "./thread";
import { RECALL_KEY, useFirstOpened, useRecallLog } from "./recall-store";
import { TEST_MODE, testData } from "./thread-test-data";
import type { Mark } from "./recall";

const DAY = 864e5;
const TEST_KEY = TEST_MODE ? `11-meander:test:recall:${TEST_MODE.data ?? "live"}` : null;
// ?treset: the test marks start again (test mode only, so the real key is never cleared)
if (TEST_MODE?.reset && TEST_KEY) {
  try { window.localStorage.removeItem(TEST_KEY); } catch {}
}
/** "Now", moved on by ?tdays in test mode. */
const clock = () => new Date(Date.now() + (TEST_MODE?.days ?? 0) * DAY);

export function useThread() {
  const real = useFirstOpened();
  const log = useRecallLog(TEST_KEY ?? RECALL_KEY);
  // the time the panel was opened; a mark moves it on, so a mark at 23:59 and the next at 00:01 land on their own days
  const [now, setNow] = useState(clock);
  // the test history is laid out from the real date, so ?tdays moves "now" past it
  const fixture = useMemo(() => (TEST_MODE?.data ? testData(TEST_MODE.data, new Date()) : null), []);
  const opened = fixture ?? real;
  const events = useMemo(() => (fixture ? [...fixture.events, ...log.events] : log.events), [fixture, log.events]);
  const thread = useMemo(() => buildThread({ opened: opened.opened, ideas: opened.ideas, events, now }), [opened, events, now]);
  const { add } = log;
  const mark = useCallback((q: string, m: Mark | "skip") => { const t = clock(); add(q, m, t); setNow(t); }, [add]);
  return { thread, now, mark, test: !!TEST_MODE };
}

/** How many of today's questions are still to ask (0, 1 or 2): the map line and the menu entry (L76). */
export function useRecallDue(): number {
  const { thread } = useThread();
  return thread.today.filter((t) => !t.done).length;
}
