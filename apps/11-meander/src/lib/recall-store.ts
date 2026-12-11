"use client";

// Where Your thread keeps its marks: one log for every topic (L71), under its own key. The visit and progress keys
// (`11-meander:visits`, `11-meander:progress` and music's) are only read here, never written or migrated. Typed
// answers are never passed in, so they can't be saved (T152).
import { useCallback, useMemo } from "react";
import { FIELD_IDS, getField, type FieldId } from "./content";
import { forField, storageKeys, type Progress } from "./progress";
import { firstOpened, type Mark, type RecallEvent } from "./recall";
import { useLocalStorage } from "./use-local-storage";
import type { Visit } from "./visits";

export const RECALL_KEY = "11-meander:recall";

const NO_EVENTS: RecallEvent[] = [];
const NO_VISITS: Visit[] = [];
const NO_PROGRESS: Progress = {};

/** Only well-formed events count: a value written by mistake or by an older build is ignored, not thrown on. */
export function cleanEvents(raw: unknown): RecallEvent[] {
  if (!Array.isArray(raw)) return NO_EVENTS;
  return raw.filter((e): e is RecallEvent =>
    !!e && typeof e.q === "string" && typeof e.at === "string" && ["got", "partly", "notyet", "skip"].includes(e.mark));
}

/** The marks log under `key` (the real one unless test mode picks another), and a way to add a mark or a "Not now". */
export function useRecallLog(key: string = RECALL_KEY) {
  const [raw, setRaw] = useLocalStorage<RecallEvent[]>(key, NO_EVENTS);
  const events = useMemo(() => cleanEvents(raw), [raw]);
  const add = useCallback(
    (q: string, mark: Mark | "skip", now: Date = new Date()) =>
      setRaw((prev) => [...cleanEvents(prev), { q, at: now.toISOString(), mark }]),
    [setRaw],
  );
  return { events, add };
}

type Opened = { opened: Record<string, string>; ideas: Record<string, string[]> };

function useFieldOpened(field: FieldId): Opened {
  const keys = storageKeys(field);
  const [visits] = useLocalStorage<Visit[]>(keys.visits, NO_VISITS);
  const [stored] = useLocalStorage<Progress>(keys.progress, NO_PROGRESS);
  return useMemo(() => {
    const f = getField(field);
    // the same cleaning the app does: only this field's schools and thinkers count
    const { visits: v, progress } = forField({ visits, progress: stored }, { school: (id) => !!f.getSchool(id), thinker: (id) => !!f.getThinker(id) });
    const opened = firstOpened(field, v, progress);
    const ideas = Object.fromEntries(Object.entries(progress).map(([id, e]) => [`${field}:${id}`, e.ideas]));
    return { opened, ideas };
  }, [field, visits, stored]);
}

/** When each school, in every field, was first opened ("field:school" → ISO time), and which of its ideas were opened. */
export function useFirstOpened(): Opened {
  // FIELD_IDS is fixed, so one hook per field in a fixed order is safe; a new field adds a line here.
  const philosophy = useFieldOpened("philosophy");
  const music = useFieldOpened("music");
  return useMemo(
    () => ({ opened: { ...philosophy.opened, ...music.opened }, ideas: { ...philosophy.ideas, ...music.ideas } }),
    [philosophy, music],
  );
}

// Fails the type check if a field is added without a line above.
const _covered: Record<(typeof FIELD_IDS)[number], true> = { philosophy: true, music: true };
void _covered;
