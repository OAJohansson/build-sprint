// Main-thread handle on the drum split worker (Phase 8 slice 1, H1, H8, H9). One per Lab page: the
// model loads once (cached in Cache Storage after the first download) and splits each looped drums
// part in the background. The drums part's buffers are transferred, so this side no longer holds them.
import type { DrumSub, SplitMethod, Unsure } from "./drum-split";
import type { SplitReq, SplitRes } from "./drumsplit.worker";
import { countRun } from "@/lib/own/foreground";

/**
 * H9: where the 219 MB MDX23C DrumSep fp16 model comes from, one config value. Production sets
 * NEXT_PUBLIC_DRUMSEP_MODEL_URL to a host the owner controls (CORS open to the app, about 219 MB,
 * Content-Length set so the download shows progress).
 * shortcut: without it the model comes from the developer's disk through the dev-only file route
 * (`/dev/drumsep-spike/file`, ~/sixam-spike/models/mdx), which answers 404 on Vercel, so the deployed
 * app splits by rough bands until the owner's host is set.
 */
export const DRUMSEP_MODEL_URL = process.env.NEXT_PUBLIC_DRUMSEP_MODEL_URL || "/dev/drumsep-spike/file/models/mdx23c_drumsep_core_fp16.onnx";

type Loaded = Extract<SplitRes, { type: "loaded" }>;
export type SplitResult = Extract<SplitRes, { type: "parts" }>;
export type SplitInfo = { method: SplitMethod; unsure: Record<DrumSub, Unsure | null> };

export class DrumSplitter {
  private worker = new Worker(new URL("./drumsplit.worker.ts", import.meta.url), { type: "module" });
  private waits = new Map<number, { resolve: (m: SplitResult | null) => void; reject: (e: Error) => void; onProgress?: (done: number, total: number) => void }>();
  private next = 1;
  readonly loaded: Promise<Loaded>;

  /** @param noGpu graders' "WebGPU off" runs (?split=rough): the model isn't fetched at all. */
  constructor(o: { noGpu?: boolean; onDownload?: (loaded: number, total: number) => void } = {}) {
    let resolve!: (m: Loaded) => void;
    this.loaded = new Promise((res) => { resolve = res; });
    this.worker.onmessage = (e: MessageEvent<SplitRes>) => {
      const m = e.data;
      if (m.type === "download") o.onDownload?.(m.loaded, m.total);
      else if (m.type === "loaded") resolve(m);
      else if (m.type === "progress") this.waits.get(m.id)?.onProgress?.(m.done, m.total);
      else if (m.type === "parts") { this.waits.get(m.id)?.resolve(m); this.waits.delete(m.id); }
      else if (m.type === "error" && m.id !== undefined) { this.waits.get(m.id)?.reject(new Error(m.message)); this.waits.delete(m.id); }
    };
    const url = new URL(DRUMSEP_MODEL_URL, location.href).href;
    this.worker.postMessage({ type: "load", url, noGpu: !!o.noGpu } satisfies SplitReq);
  }

  /** Splits one stereo drums part (its buffers are transferred). Resolves null when cancelled. */
  split(left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>, rate: number, o: { rough?: boolean; onProgress?: (done: number, total: number) => void } = {}) {
    const id = this.next++;
    countRun("drumSplit");
    const promise = new Promise<SplitResult | null>((resolve, reject) => {
      this.waits.set(id, { resolve, reject, onProgress: o.onProgress });
      this.worker.postMessage({ type: "split", id, left, right, rate, rough: !!o.rough } satisfies SplitReq, [left.buffer, right.buffer]);
    });
    return { id, promise };
  }

  cancel(id: number) {
    this.worker.postMessage({ type: "cancel", id } satisfies SplitReq);
    this.waits.get(id)?.resolve(null);
    this.waits.delete(id);
  }

  stop() {
    this.worker.terminate();
    this.waits.forEach((w) => w.resolve(null));
    this.waits.clear();
  }
}
