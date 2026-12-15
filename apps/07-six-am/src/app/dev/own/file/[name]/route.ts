import type { NextRequest } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";

// Graders' sandbox (Phase 8 slice 3, T270): the test files for "Songs you own", made from the scratch
// multitracks by ~/sixam-spike/own-test/make.py, served from the developer's disk to /dev/own (which
// hands them to the app as if dropped: they are copied into the sandbox's own OPFS folder, never
// uploaded anywhere). Dev only, or a local `next start` with SIXAM_LOCAL_FILES=1; 404 on Vercel.
const NAME = /^[A-Za-z0-9 ()_.-]+\.(wav|mp3|aiff)$/;

export async function GET(_req: NextRequest, ctx: RouteContext<"/dev/own/file/[name]">) {
  if (process.env.NODE_ENV === "production" && process.env.SIXAM_LOCAL_FILES !== "1") return new Response("Not found", { status: 404 });
  const name = decodeURIComponent((await ctx.params).name);
  if (!NAME.test(name) || name.includes("..")) return new Response("Bad name", { status: 400 });
  const file = path.join(process.env.SPIKE_DIR || path.join(os.homedir(), "sixam-spike"), "own-test", name);
  const s = await stat(file).catch(() => null);
  if (!s?.isFile()) return new Response("Not found", { status: 404 });
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { "content-length": String(s.size), "content-type": "application/octet-stream", "cache-control": "no-store", "x-last-modified": String(Math.floor(s.mtimeMs)) } });
}
