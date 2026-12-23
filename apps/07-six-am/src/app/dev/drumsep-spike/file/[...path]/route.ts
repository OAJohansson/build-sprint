import type { NextRequest } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";

// Dev-only file server for the DrumSep WebGPU gate (L304): the 438 MB / 219 MB ONNX models and the
// spike's WAV fixtures stay in the scratch folder outside the repo (SPIKE_DIR, default ~/sixam-spike)
// and are never committed or deployed. Production answers 404, unless SIXAM_LOCAL_FILES=1 (graders'
// local `next start` on this Mac, Phase 8; never set on Vercel). Phase 8 slice 1 also serves the
// drum model to the app (drumsplit-client.ts, until NEXT_PUBLIC_DRUMSEP_MODEL_URL is set) and the
// test loops in data/ and clips/ to /dev/drums-apart.
// shortcut: models served from the developer's disk; production must fetch from a model host
// (e.g. a Hugging Face repo, like demucs-web) before this leaves the spike.
const NAME = /^[A-Za-z0-9_]+(\.onnx|\.wav)?$/;

export async function GET(_req: NextRequest, ctx: RouteContext<"/dev/drumsep-spike/file/[...path]">) {
  if (process.env.NODE_ENV === "production" && process.env.SIXAM_LOCAL_FILES !== "1") return new Response("Not found", { status: 404 });
  const parts = (await ctx.params).path;
  if (!parts.every((p) => NAME.test(p))) return new Response("Bad path", { status: 400 });
  const base = process.env.SPIKE_DIR || path.join(os.homedir(), "sixam-spike");
  let file: string;
  if (parts[0] === "models" && parts.length === 2 && parts[1].endsWith(".onnx")) file = path.join(base, "models", "mdx", parts[1]);
  else if ((parts[0] === "out" || parts[0] === "data" || parts[0] === "clips") && parts.at(-1)!.endsWith(".wav")) file = path.join(base, ...parts);
  else return new Response("Not found", { status: 404 });
  const s = await stat(file).catch(() => null);
  if (!s?.isFile()) return new Response("Not found", { status: 404 });
  const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(body, { headers: { "content-length": String(s.size), "content-type": "application/octet-stream", "cache-control": "no-store" } });
}
