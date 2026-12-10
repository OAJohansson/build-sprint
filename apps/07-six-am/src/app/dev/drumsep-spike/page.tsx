import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DrumsepSpike } from "./spike";

// DrumSep WebGPU gate (L304), dev only: MDX23C DrumSep on a 16-bar drums part in the browser,
// timings, SI-SDR against the ORT-CPU reference, and playback of each part. Not a product screen.
// Query: ?auto=1&model=fp32|fp16&ep=webgpu|wasm&opt=basic|all&overlap=4&loops=tgheer1,riesling1&cache=1
export const metadata: Metadata = { title: "Six AM · DrumSep spike" };

export default async function Page(props: PageProps<"/dev/drumsep-spike">) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return (
    <DrumsepSpike
      auto={one(q.auto) === "1"}
      model={one(q.model) === "fp16" ? "fp16" : "fp32"}
      ep={one(q.ep) === "wasm" ? "wasm" : "webgpu"}
      opt={one(q.opt) === "all" ? "all" : "basic"}
      overlap={Number(one(q.overlap) ?? 4)}
      loops={(one(q.loops) ?? "tgheer1,riesling1").split(",").filter(Boolean)}
      useCache={one(q.cache) !== "0"}
    />
  );
}
