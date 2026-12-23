import Link from "next/link";

// R8b (L273d): the map's one way into the Studio, replacing the Phase 3 "Start a track from this".
// It opens the song's one rebuild (made on first open, reopened after). Placed in the Lab's header
// beside Listen / Make; the Studio does the rest (/?rebuild=<the map's id>).
export const rebuildHref = (mapId: string) => `/?rebuild=${encodeURIComponent(mapId)}`;

export function RebuildLink({ mapId, className }: { mapId: string; className?: string }) {
  return (
    // Client-side, so the song heard stays in memory on the way there and back (L344).
    <Link className={className} href={rebuildHref(mapId)} title="This song's track in the Studio, section by section, with the parts you have put in it">
      Open in the Studio
    </Link>
  );
}
