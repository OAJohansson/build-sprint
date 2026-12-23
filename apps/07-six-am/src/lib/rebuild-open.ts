import { api, ApiError, type Api } from "@/lib/api";
import { shortTitle, type LibrarySound } from "@/lib/make/library";
import { layOut, swapParts, type BuiltPart } from "@/lib/make/all";
import { mentorApi } from "@/lib/mentor/client";
import { isOwnId, readSongData } from "@/lib/own/store";
import { rebuildDoc, rebuildTrackId } from "@/lib/rebuild";
import type { Track } from "@/lib/tracks";

/** A song's rebuild: the saved one if it exists, else a new one from its map; null when the song
 *  has no map (a track with no map has no rebuild, L272). */
export async function openRebuild(client: Api, code: string, mapId: string): Promise<Track | null> {
  const id = rebuildTrackId(mapId);
  // Phase 8 slice 3 (H6, H7): a song you own keeps its map in this browser only. U10-5: its drum
  // hints come from its split drum parts (songs split before drumLevels was saved carry them in song.json).
  const own = isOwnId(mapId) ? await readSongData(mapId) : null;
  const ownMap = own ? { ...own.map, drumLevels: own.map.drumLevels ?? own.drums.subLevels.slice(0, 3) } : null;
  try {
    const t = await client.get(id);
    // A rebuild made before U10-5: its hints are refreshed from the split parts (same sections only).
    const rb = t.doc.rebuild;
    if (ownMap && rb) {
      const fresh = rebuildDoc(ownMap).rebuild!.sections;
      if (fresh.length === rb.sections.length && fresh.every((x, i) => x.start === rb.sections[i].start && x.bars === rb.sections[i].bars)) t.doc = { ...t.doc, rebuild: { ...rb, sections: fresh } };
    }
    return t;
  } catch (e) { if (!(e instanceof ApiError && e.status === 404)) throw e; }
  let map;
  if (ownMap) map = ownMap;
  else try { map = await mentorApi(code).map(mapId); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
  if (!map) return null;
  return client.save(id, `${shortTitle(map.title || "Untitled")}, rebuilt`.slice(0, 80), rebuildDoc(map));
}

/** Lays saved parts out over the song's rebuild and saves it; how many blocks went in, null with no map. Saved somewhere
 *  else in between (a Studio tab), it starts again from the newer one, so nobody's change is lost. */
export async function layOutRebuild(code: string, mapId: string, parts: BuiltPart[], homeBar?: number, replace = false): Promise<number | null> {
  const client = api(code);
  for (let go = 0; ; go++) {
    const t = await openRebuild(client, code, mapId);
    if (!t) return null;
    const swap = replace ? swapParts(t.doc, parts) : { doc: t.doc, swapped: 0 }, { doc, filled } = layOut(swap.doc, parts, homeBar);
    if (!filled && !swap.swapped) return 0;
    try { await client.save(t.id, t.name, doc, t.updatedAt); return filled + swap.swapped; }
    catch (e) { if (!(e instanceof ApiError && e.status === 409) || go >= 3) throw e; }
  }
}
