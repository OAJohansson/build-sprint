import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { OwnSandbox } from "./sandbox";

// Phase 8 slice 3 graders' sandbox (T270): "Songs you own" in its own namespace ("own-sandbox": its
// own OPFS folder and list key, ids "own:sb:…"), so tests never touch the owner's real songs. The
// test files in ~/sixam-spike/own-test (SPIKE_DIR) can be added with one click or from a script:
//   await __sixamOwnSandbox.addTest("Night Drive (6 min test).wav")
// A song opens in the real Lab at /map?id=own:sb:<id> (no access code needed). Hooks:
//   __sixamOwn (job, stored bytes, files per song, cancel, remove), __sixamOwnOpen (reopen time and
//   model runs), __sixamModelRuns. Dev only, or a local `next start` with SIXAM_LOCAL_FILES=1.
export const metadata: Metadata = { title: "Six AM · Songs you own (sandbox)" };

export default async function Page() {
  await connection();
  if (process.env.NODE_ENV === "production" && process.env.SIXAM_LOCAL_FILES !== "1") notFound();
  const dir = path.join(process.env.SPIKE_DIR || path.join(os.homedir(), "sixam-spike"), "own-test");
  const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => /\.(wav|mp3|aiff)$/.test(f) && !f.startsWith("_")).sort();
  return <OwnSandbox files={files} />;
}
