// Main-thread handle on Make's workers (S3). Two workers, so a "Suggest settings" search (~0.5 s)
// never holds up the re-render after a knob turn. Each call returns a promise; a newer render makes
// an older one's result stale (the caller checks `latest`).
import type { MakeRequest, MakeResponse } from "./jobs";
import { altId, isBuiltId } from "./built-ids";
import { getKitSample, type KitSample } from "./kit-samples";

type Req = MakeRequest extends infer R ? (R extends MakeRequest ? Omit<R, "id"> : never) : never;
type Res<T extends MakeRequest["type"]> = Extract<MakeResponse, { type: T }>;

class Mailbox {
  private worker = new Worker(new URL("./make.worker.ts", import.meta.url), { type: "module" });
  private waits = new Map<number, { resolve: (m: MakeResponse) => void; reject: (e: Error) => void }>();
  private next = 1;
  /** Phase 7: the recordings this worker already holds (sent once, then named by id). */
  private sent = new Set<string>();
  /** The loaded recordings among `ids` this worker doesn't have yet (copied, not transferred: the page keeps playing them). */
  kit(ids: Iterable<string> = []): Record<string, KitSample> | undefined {
    let out: Record<string, KitSample> | undefined;
    for (const id of [...ids].flatMap((x) => (isBuiltId(x) ? [x, altId(x)] : [x]))) {
      if (this.sent.has(id)) continue;
      const x = getKitSample(id);
      if (!x) continue;
      (out ??= {})[id] = x;
      this.sent.add(id);
    }
    return out;
  }
  constructor() {
    this.worker.onmessage = (e: MessageEvent<MakeResponse>) => {
      const m = e.data, w = this.waits.get(m.id);
      if (!w) return;
      this.waits.delete(m.id);
      if (m.type === "error") w.reject(new Error(m.message));
      else w.resolve(m);
    };
    this.worker.onerror = (e) => { for (const w of this.waits.values()) w.reject(new Error(e.message || "Make worker failed")); this.waits.clear(); };
  }
  send(r: Req, transfer: Transferable[] = []): Promise<MakeResponse> {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.waits.set(id, { resolve, reject });
      this.worker.postMessage({ ...r, id }, transfer);
    });
  }
  stop() { this.worker.terminate(); this.waits.clear(); }
}

export class MakeClient {
  private main = new Mailbox();
  private search = new Mailbox();
  private renders = 0;
  private drumRenders = 0;
  private melodyRenders = 0;
  private fxRenders = 0;

  /** Reads a copy of the part (the copy is transferred, then zeroed in the worker). */
  read(r: Omit<Extract<MakeRequest, { type: "read" }>, "id" | "type">) {
    return this.main.send({ type: "read", ...r }, [r.left.buffer, r.right.buffer]) as Promise<Res<"read">>;
  }
  /** Renders Mine; `stale()` is true once a newer render was asked for. */
  render(r: Omit<Extract<MakeRequest, { type: "render" }>, "id" | "type">, kitIds: string[] = []) {
    const n = ++this.renders;
    return (this.main.send({ type: "render", ...r, kit: this.main.kit(kitIds) }) as Promise<Res<"render">>).then((res) => ({ res, stale: n !== this.renders }));
  }
  /** The bass built from a copy of its part (transferred, then zeroed in the worker). */
  bassBuild(r: Omit<Extract<MakeRequest, { type: "bass-build" }>, "id" | "type">) {
    return this.search.send({ type: "bass-build", ...r }, [r.left.buffer, r.right.buffer]) as Promise<Res<"bass-build">>;
  }
  suggest(r: Omit<Extract<MakeRequest, { type: "suggest" }>, "id" | "type">, kitIds: string[] = []) {
    return this.search.send({ type: "suggest", ...r, kit: this.search.kit(kitIds) }) as Promise<Res<"suggest">>;
  }
  /** Phase 5 drums: read a copy of the looped drum part (transferred, then zeroed in the worker). */
  drumsRead(r: Omit<Extract<MakeRequest, { type: "drums-read" }>, "id" | "type">) {
    const parts = r.parts ? Object.values(r.parts).flat().map((a) => a.buffer) : [];
    return this.main.send({ type: "drums-read", ...r }, [r.left.buffer, r.right.buffer, ...parts]) as Promise<Res<"drums-read">>;
  }
  /** Mine's three rows; `stale` once a newer drums render was asked for. */
  drumsRender(r: Omit<Extract<MakeRequest, { type: "drums-render" }>, "id" | "type">, kitIds: string[] = []) {
    const n = ++this.drumRenders;
    return (this.main.send({ type: "drums-render", ...r, kit: this.main.kit(kitIds) }) as Promise<Res<"drums-render">>).then((res) => ({ res, stale: n !== this.drumRenders }));
  }
  /** One row's sound built from a copy of its split part (transferred, then zeroed in the worker). */
  drumsBuild(r: Omit<Extract<MakeRequest, { type: "drums-build" }>, "id" | "type">, kitIds: string[] = []) {
    return this.search.send({ type: "drums-build", ...r, kit: this.search.kit(kitIds) }, [r.left.buffer, r.right.buffer]) as Promise<Res<"drums-build">>;
  }
  drumsSuggest(r: Omit<Extract<MakeRequest, { type: "drums-suggest" }>, "id" | "type">, kitIds: string[] = []) {
    return this.search.send({ type: "drums-suggest", ...r, kit: this.search.kit(kitIds) }) as Promise<Res<"drums-suggest">>;
  }
  /** Slice 2, melody: read a copy of the looped "other" part (transferred, then zeroed in the worker). */
  melodyRead(r: Omit<Extract<MakeRequest, { type: "melody-read" }>, "id" | "type">) {
    return this.main.send({ type: "melody-read", ...r }, [r.left.buffer, r.right.buffer]) as Promise<Res<"melody-read">>;
  }
  melodyRender(r: Omit<Extract<MakeRequest, { type: "melody-render" }>, "id" | "type">) {
    const n = ++this.melodyRenders;
    return (this.main.send({ type: "melody-render", ...r }) as Promise<Res<"melody-render">>).then((res) => ({ res, stale: n !== this.melodyRenders }));
  }
  /** The chords' and lead's sound built from a copy of their part (transferred, then zeroed in the worker). */
  melodyBuild(r: Omit<Extract<MakeRequest, { type: "melody-build" }>, "id" | "type">) {
    return this.search.send({ type: "melody-build", ...r }, [r.left.buffer, r.right.buffer]) as Promise<Res<"melody-build">>;
  }
  melodySuggest(r: Omit<Extract<MakeRequest, { type: "melody-suggest" }>, "id" | "type">) {
    return this.search.send({ type: "melody-suggest", ...r }) as Promise<Res<"melody-suggest">>;
  }
  /** Phase 6 spike: read a copy of the looped "other" part into chord names (reader A or B); transferred, then zeroed in the worker. */
  chordsRead(r: Omit<Extract<MakeRequest, { type: "chords-read" }>, "id" | "type">) {
    return this.main.send({ type: "chords-read", ...r }, [r.left.buffer, r.right.buffer]) as Promise<Res<"chords-read">>;
  }
  /** Phase 6 slice 4 (K7): read the lead of a copy of the looped "other" part (transferred, then zeroed in the worker). */
  leadRead(r: Omit<Extract<MakeRequest, { type: "lead-read" }>, "id" | "type">) {
    return this.main.send({ type: "lead-read", ...r }, [r.left.buffer, r.right.buffer]) as Promise<Res<"lead-read">>;
  }
  /** Slice 3, FX: measure copies of the drop's parts (transferred, then zeroed in the worker). */
  fxRead(r: Omit<Extract<MakeRequest, { type: "fx-read" }>, "id" | "type">) {
    return this.main.send({ type: "fx-read", ...r }, [r.fxL.buffer, r.fxR.buffer, r.mixL.buffer, r.mixR.buffer, r.drL.buffer, r.drR.buffer]) as Promise<Res<"fx-read">>;
  }
  fxRender(r: Omit<Extract<MakeRequest, { type: "fx-render" }>, "id" | "type">) {
    const n = ++this.fxRenders;
    return (this.main.send({ type: "fx-render", ...r }, r.mixL && r.mixR ? [r.mixL.buffer as ArrayBuffer, r.mixR.buffer as ArrayBuffer] : []) as Promise<Res<"fx-render">>).then((res) => ({ res, stale: n !== this.fxRenders }));
  }
  private mixes = 0;
  /** Every layer of Mine as one, as loud as the original's layers together; the copies are transferred, the original's zeroed in the worker. */
  allMix(r: Omit<Extract<MakeRequest, { type: "all-mix" }>, "id" | "type">) {
    const n = ++this.mixes;
    return (this.main.send({ type: "all-mix", ...r }, [r.origL.buffer, r.origR.buffer, r.left.buffer, r.right.buffer] as ArrayBuffer[]) as Promise<Res<"all-mix">>).then((res) => ({ res, stale: n !== this.mixes }));
  }
  stop() { this.main.stop(); this.search.stop(); }
}
