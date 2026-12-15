"use client";

import { JobChip } from "@/components/own/job-chip";
import { OwnSongs } from "@/components/own/own-songs";
import { Logo } from "@/components/studio/logo";
import { SettingsLink, ViewsNav } from "@/components/views-nav";
import { addOwnFile } from "@/lib/own/job";
import a from "@/components/analyse/analyse.module.css";
import { useEffect } from "react";

declare global { interface Window { __sixamOwnSandbox?: { files: string[]; addTest: (name: string) => Promise<{ id: string; existing: boolean; error?: string }> } } }

/** A test file from the developer's disk, handed to the app as a dropped File would be. */
async function addTest(name: string) {
  const r = await fetch(`/dev/own/file/${encodeURIComponent(name)}`, { cache: "no-store" });
  if (!r.ok) return { id: "", existing: false, error: `${name}: ${r.status}` };
  const f = new File([await r.blob()], name, { lastModified: Number(r.headers.get("x-last-modified")) || 0 });
  return addOwnFile("own-sandbox", f);
}

export function OwnSandbox({ files }: { files: string[] }) {
  useEffect(() => {
    window.__sixamOwnSandbox = { files, addTest };
    return () => { delete window.__sixamOwnSandbox; };
  }, [files]);
  return (
    <div className={a.root} style={{ minHeight: "100dvh", background: "#131110", color: "#f1e6d3" }}>
      <header className={a.appBar} style={{ height: 52 }}>
        <div className={a.logo}><Logo className={a.mark} />Six AM</div>
        <ViewsNav current="analyse" />
        <div className={a.appRight}><JobChip /><SettingsLink /></div>
      </header>
      <p style={{ padding: "16px 20px 0", font: "400 12.5px var(--f-mono)", color: "#aa9c88" }}>
        Sandbox: a separate store from your real songs. Test files:{" "}
        {files.length ? files.map((f) => <button key={f} className={a.actBtn} style={{ margin: "0 10px" }} onClick={() => void addTest(f)}>{f}</button>) : "none (run ~/sixam-spike/own-test/make.py)"}
      </p>
      <OwnSongs ns="own-sandbox" />
    </div>
  );
}
