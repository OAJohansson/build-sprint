// Main-thread handle on the listening-aids worker (Phase 8 slice 2, H3). One per Lab page; the "other"
// part's copy is transferred, so this side no longer holds it.
import type { AidsReq, AidsRes } from "./aids.worker";

export type AidsResult = Extract<AidsRes, { type: "parts" }>;

export class AidsSplitter {
  private worker = new Worker(new URL("./aids.worker.ts", import.meta.url), { type: "module" });
  private waits = new Map<number, { resolve: (m: AidsResult | null) => void; reject: (e: Error) => void; onProgress?: (x: number) => void }>();
  private next = 1;

  constructor() {
    this.worker.onmessage = (e: MessageEvent<AidsRes>) => {
      const m = e.data;
      if (m.type === "progress") this.waits.get(m.id)?.onProgress?.(m.x);
      else if (m.type === "parts") { this.waits.get(m.id)?.resolve(m); this.waits.delete(m.id); }
      else if (m.type === "error") { this.waits.get(m.id)?.reject(new Error(m.message)); this.waits.delete(m.id); }
    };
  }

  split(left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>, rate: number, onProgress?: (x: number) => void) {
    const id = this.next++;
    const promise = new Promise<AidsResult | null>((resolve, reject) => {
      this.waits.set(id, { resolve, reject, onProgress });
      this.worker.postMessage({ type: "split", id, left, right, rate } satisfies AidsReq, [left.buffer, right.buffer]);
    });
    return { id, promise };
  }

  cancel(id: number) {
    this.worker.postMessage({ type: "cancel", id } satisfies AidsReq);
    this.waits.get(id)?.resolve(null);
    this.waits.delete(id);
  }

  stop() {
    this.worker.terminate();
    this.waits.forEach((w) => w.resolve(null));
    this.waits.clear();
  }
}
