// Built sounds' ids (built-sounds-design.md): "kick-built-1a2b3c4d", the row and a hash of the recipe, so a
// saved sound finds its own recipe again and two songs' kicks never mix. No audio code here, so the
// server's parsers can use it.
import type { P7Row, P7Sound } from "./kit-p7";

const ID = /^(kick|clap|hat|ohat|perc|ride)-built-[0-9a-f]{8}$/;
export const isBuiltId = (v: unknown): v is string => typeof v === "string" && ID.test(v);
/** The id of the sound every second beat plays, when the song alternates two (never saved or shown on its own). */
export const altId = (id: string) => `${id}~b`;

const NAME: Record<P7Row, string> = { kick: "Built kick", clap: "Built clap", hat: "Built closed hat", ohat: "Built open hat", perc: "Built percussion", ride: "Built ride" };
/** What Make shows for a built sound, in the shape of a kit sound. */
export function builtSound(id: string): P7Sound | undefined {
  const row = ID.exec(id)?.[1] as P7Row | undefined;
  if (!row) return undefined;
  return {
    id, name: NAME[row], row, family: "built from the song", feel: "from the song", dirty: false, brightnessHz: 0, lengthS: 0, seconds: 0, url: "",
    about: "Six AM measured this sound in the song and built its own version: no recording of the original is in it.",
    source: { soundId: 0, page: "", title: "", author: "Six AM", licence: "CC0 1.0" },
  };
}

/** 8 hex digits from any plain data (FNV-1a). */
export function hash8(v: unknown): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}
