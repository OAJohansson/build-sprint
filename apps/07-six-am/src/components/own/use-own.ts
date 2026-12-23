"use client";

import { useSyncExternalStore } from "react";
import { getJob, subscribeJob, type JobState } from "@/lib/own/job";
import { readSongs, subscribeSongs, type OwnNs, type OwnSong } from "@/lib/own/store";

const NONE: OwnSong[] = [];

/** The songs you own in a namespace (this browser's list). */
export function useOwnSongs(ns: OwnNs): OwnSong[] {
  return useSyncExternalStore(subscribeSongs, () => readSongs(ns), () => NONE);
}

/** The split running now, if any (any namespace). */
export function useOwnJob(): JobState | null {
  return useSyncExternalStore(subscribeJob, getJob, () => null);
}
