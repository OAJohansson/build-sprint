// Songs you own (Phase 8 slice 3, H6, H7): what is kept, and where. All of it stays in this browser,
// on this computer; nothing is uploaded.
// - The list (name, size, a few numbers for the row: tempo, key, styles) in localStorage, so a song
//   whose parts were cleared by the browser can still say "parts gone, split again".
// - Per song, in the Origin Private File System (OPFS), folder <namespace>/<song id>/:
//   source.<ext>  the owner's own copy of the file they chose (kept so Rebuild's Original is the file
//                 itself and a song can be split again without choosing it again; counted in the size)
//   song.json     the analysis and the map (numbers only), the drum split's method, per-bar levels
//   bass.pcm, other.pcm, vocals.pcm, kick.pcm, claps.pcm, hats.pcm, rest.pcm
//                 the split parts: 16-bit stereo, interleaved, 44.1 kHz (the drums part is the sum of
//                 its four drum parts, so it isn't stored twice)
// Graders' sandbox (T270): namespace "own-sandbox" (ids "own:sb:…"), its own list key and folder.
import type { EarsAnalysis } from "@/lib/ears/results";
import type { TrackMap } from "@/lib/map/types";
import { totalBytes } from "./size";

// shortcut: parts are plain 16-bit PCM (~1.2 MB per second of song for seven parts, 505 MB for the 6-min test file with its copy); store them compressed (e.g. FLAC/Opus in a worker) if the size bites.
export type OwnNs = "own" | "own-sandbox";
export const PART_FILES = ["bass", "other", "vocals", "kick", "claps", "hats", "rest"] as const;
export type PartFile = (typeof PART_FILES)[number];

/** One row of the list (localStorage). `bytes` is what it takes on this computer now. */
export type OwnSong = {
  id: string;
  name: string;
  fileName: string;
  fileBytes: number;
  ext: string;
  addedAt: string;
  state: "splitting" | "kept" | "stopped" | "failed";
  error?: string;
  durationSec: number;
  bytes: number;
  row: { bpm: number; key: string; scale: string; styles: { style: string; p: number }[]; energy: number; brightness: number } | null;
};

/** song.json: what Listen, Make and Rebuild need besides the parts (numbers only). */
export type OwnSongData = {
  version: 1;
  map: TrackMap;
  analysis: EarsAnalysis;
  frames: number;
  rate: number;
  drums: { method: "model" | "bands"; why: string | null; subLevels: (number | null)[][] };
};

export const isOwnId = (id: string) => id.startsWith("own:");
export const nsOf = (id: string): OwnNs => (id.startsWith("own:sb:") ? "own-sandbox" : "own");
export const ownId = (ns: OwnNs, key: string) => (ns === "own-sandbox" ? `own:sb:${key}` : `own:${key}`);
/** The folder name for a song id (no colons in OPFS names). */
const dirName = (id: string) => id.replace(/^own:(sb:)?/, "");
const listKey = (ns: OwnNs) => `07-six-am:${ns}:songs`;

/** A stable id for a chosen file (name, size, date): dropping the same file again finds it. */
export function fileKey(f: { name: string; size: number; lastModified: number }): string {
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (const ch of `${f.name}|${f.size}|${f.lastModified}`) {
    const c = ch.codePointAt(0)!;
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

// ── The list ──────────────────────────────────────────────────────────────────────────────────────

const listeners = new Set<() => void>();
const cache = new Map<OwnNs, OwnSong[]>();
export function subscribeSongs(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
const EMPTY: OwnSong[] = [];

export function readSongs(ns: OwnNs): OwnSong[] {
  if (typeof window === "undefined") return EMPTY;
  const hit = cache.get(ns);
  if (hit) return hit;
  let list: OwnSong[] = [];
  try { list = JSON.parse(localStorage.getItem(listKey(ns)) ?? "[]") as OwnSong[]; } catch { list = []; }
  cache.set(ns, list);
  return list;
}

function writeSongs(ns: OwnNs, list: OwnSong[]) {
  cache.set(ns, list);
  try { localStorage.setItem(listKey(ns), JSON.stringify(list)); } catch { /* storage full or blocked: the list stays for this page */ }
  listeners.forEach((f) => f());
}

export function putSong(ns: OwnNs, song: OwnSong) {
  const list = readSongs(ns);
  const i = list.findIndex((x) => x.id === song.id);
  writeSongs(ns, i < 0 ? [...list, song] : list.map((x) => (x.id === song.id ? song : x)));
}
export function patchSong(ns: OwnNs, id: string, patch: Partial<OwnSong>) {
  const s = readSongs(ns).find((x) => x.id === id);
  if (s) putSong(ns, { ...s, ...patch });
}
export function dropSong(ns: OwnNs, id: string) { writeSongs(ns, readSongs(ns).filter((x) => x.id !== id)); }
export const songById = (id: string) => readSongs(nsOf(id)).find((x) => x.id === id) ?? null;
export const storedTotal = (ns: OwnNs) => totalBytes(readSongs(ns));

// ── OPFS ─────────────────────────────────────────────────────────────────────────────────────────

async function nsDir(ns: OwnNs) {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(ns, { create: true });
}
export async function songDir(id: string, create = false): Promise<FileSystemDirectoryHandle | null> {
  try { return await (await nsDir(nsOf(id))).getDirectoryHandle(dirName(id), { create }); } catch { return null; }
}
export async function removeSongFiles(id: string) {
  try { await (await nsDir(nsOf(id))).removeEntry(dirName(id), { recursive: true }); } catch { /* already gone */ }
}

/** Deletes a song's parts made so far (and its map), keeping the source copy for "Split again". */
export async function removePartsOnly(id: string) {
  const dir = await songDir(id);
  if (!dir) return;
  for (const n of ["drums.pcm", "bass.pcm", "other.pcm", "vocals.pcm", "kick.pcm", "claps.pcm", "hats.pcm", "rest.pcm", "song.json"]) await dir.removeEntry(n).catch(() => {});
}

/** Every file of a song and its size (graders: what is stored where). */
export async function songFiles(id: string): Promise<{ name: string; bytes: number }[]> {
  const dir = await songDir(id);
  if (!dir) return [];
  const out: { name: string; bytes: number }[] = [];
  for await (const [name, h] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
    if (h.kind === "file") out.push({ name, bytes: (await (h as FileSystemFileHandle).getFile()).size });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export async function readSongData(id: string): Promise<OwnSongData | null> {
  const dir = await songDir(id);
  if (!dir) return null;
  try { return JSON.parse(await (await (await dir.getFileHandle("song.json")).getFile()).text()) as OwnSongData; } catch { return null; }
}

export async function writeJson(dir: FileSystemDirectoryHandle, name: string, data: unknown) {
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(JSON.stringify(data));
  await w.close();
}

/** The parts' files as File snapshots (reads are lazy slices), or null when any is missing: "parts gone". */
export async function openParts(id: string): Promise<Record<PartFile, File> | null> {
  const dir = await songDir(id);
  if (!dir) return null;
  try {
    const files = await Promise.all(PART_FILES.map(async (p) => (await dir.getFileHandle(`${p}.pcm`)).getFile()));
    return Object.fromEntries(PART_FILES.map((p, i) => [p, files[i]])) as Record<PartFile, File>;
  } catch { return null; }
}

export async function sourceFile(id: string): Promise<File | null> {
  const s = songById(id), dir = await songDir(id);
  if (!s || !dir) return null;
  try { return await (await dir.getFileHandle(`source.${s.ext}`)).getFile(); } catch { return null; }
}

/** Frames [from, to) of one stored part, as two float channels. */
export async function readPart(f: File, from: number, to: number): Promise<[Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]> {
  const total = f.size / 4;
  const a = Math.max(0, Math.min(total, from)), b = Math.max(a, Math.min(total, to));
  const n = to - from;
  const L = new Float32Array(n), R = new Float32Array(n);
  if (b > a) {
    const pcm = new Int16Array(await f.slice(a * 4, b * 4).arrayBuffer());
    const off = a - from;
    for (let i = 0, j = 0; j < pcm.length; i++, j += 2) { L[off + i] = pcm[j] / 32768; R[off + i] = pcm[j + 1] / 32768; }
  }
  return [L, R];
}

/** Float stereo → 16-bit interleaved (clipped), for writing a part. */
export function toPcm16(L: Float32Array, R: Float32Array, from = 0, to = L.length): Int16Array<ArrayBuffer> {
  const out = new Int16Array((to - from) * 2);
  for (let i = from, j = 0; i < to; i++, j += 2) {
    out[j] = Math.max(-32768, Math.min(32767, Math.round(L[i] * 32768)));
    out[j + 1] = Math.max(-32768, Math.min(32767, Math.round(R[i] * 32768)));
  }
  return out;
}

/** Bytes this browser holds for the song now (the files that exist), for the list's size. */
export async function measureSong(id: string) {
  return (await songFiles(id)).reduce((t, f) => t + f.bytes, 0);
}

/**
 * On load: a song left "splitting" by a closed page is "stopped" (its source copy is kept, so it can
 * be split again without choosing the file); a kept song whose parts are gone says so.
 */
export async function checkSongs(ns: OwnNs, running: string | null) {
  // U10-6: a folder no row points to (a removal the closing page didn't finish) is deleted.
  try {
    const ids = new Set(readSongs(ns).map((x) => dirName(x.id)));
    const dir = await nsDir(ns);
    const stray: string[] = [];
    for await (const [name] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) if (!ids.has(name)) stray.push(name);
    for (const name of stray) await dir.removeEntry(name, { recursive: true }).catch(() => {});
  } catch { /* no OPFS: nothing to sweep */ }
  for (const s of readSongs(ns)) {
    if (s.id === running) continue;
    // Final regression (storage): a stopped split's finished parts are deleted, as on the failure path,
    // so the list's size is what this browser holds; songs stopped before this fix are swept too.
    if (s.state === "splitting" || s.state === "stopped") {
      await removePartsOnly(s.id);
      patchSong(ns, s.id, { state: "stopped", bytes: await measureSong(s.id) });
    }
    else if (s.state === "kept" && !(await openParts(s.id))) patchSong(ns, s.id, { state: "failed", error: "gone", bytes: await measureSong(s.id) });
    else { const bytes = await measureSong(s.id); if (bytes !== s.bytes) patchSong(ns, s.id, { bytes }); }
  }
}

/** What the Lab's transport plays an owned song from: the parts on disk, read a little ahead. */
export type OwnSource = { id: string; rate: number; frames: number; parts: Record<PartFile, File>; method: "model" | "bands"; why: string | null };
