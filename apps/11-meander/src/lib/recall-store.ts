"use client";

// Where Your thread keeps its marks: one log for every topic (L71), under its own key. The visit and progress keys
// (`11-meander:visits`, `11-meander:progress` and music's) are only read here, never written or migrated. Typed
// answers are never passed in, so they can't be saved (T152).
import { useCallback, useMemo } from "react";
import { FIELD_IDS, type FieldId } from "./content";
import { storageKeys, type Progress } from "./progress";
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

/** The marks log, and a way to add a mark or a "Not now". */
export function useRecallLog() {
  const [raw, setRaw] = useLocalStorage<RecallEvent[]>(RECALL_KEY, NO_EVENTS);
  const events = useMemo(() => cleanEvents(raw), [raw]);
  const add = useCallback(
    (q: string, mark: Mark | "skip", now: Date = new Date()) =>
      setRaw((prev) => [...cleanEvents(prev), { q, at: now.toISOString(), mark }]),
    [setRaw],
  );
  return { events, add };
}

function useFieldOpened(field: FieldId) {
  const keys = storageKeys(field);
  const [visits] = useLocalStorage<Visit[]>(keys.visits, NO_VISITS);
  const [progress] = useLocalStorage<Progress>(keys.progress, NO_PROGRESS);
  return useMemo(
    () => firstOpened(field, Array.isArray(visits) ? visits : [], progress && typeof progress === "object" ? progress : {}),
    [field, visits, progress],
  );
}

/** When each school, in every field, was first opened ("field:school" → ISO time). */
export function useFirstOpened(): Record<string, string> {
  // FIELD_IDS is fixed, so one hook per field in a fixed order is safe; a new field adds a line here.
  const philosophy = useFieldOpened("philosophy");
  const music = useFieldOpened("music");
  return useMemo(() => ({ ...philosophy, ...music }), [philosophy, music]);
}

// Fails the type check if a field is added without a line above.
const _covered: Record<(typeof FIELD_IDS)[number], true> = { philosophy: true, music: true };
void _covered;
