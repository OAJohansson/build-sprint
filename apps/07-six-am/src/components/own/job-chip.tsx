"use client";

// Design round 6, 1.7: while a song you own splits, the job sits in the app bar of every page
// (All tracks and a song's Lab), with its progress, the time left and Cancel.
import { cancelJob } from "@/lib/own/job";
import { useOwnJob } from "./use-own";
import o from "./own.module.css";

export function JobChip() {
  const job = useOwnJob();
  if (!job) return null;
  const pct = Math.round(job.progress * 100);
  return (
    <div className={o.job} role="status" aria-live="polite" data-own-job="">
      <span>Splitting</span>
      <span className={o.jobName} title={job.name}>{job.name}</span>
      <span className={o.pb} role="progressbar" aria-label="Split progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${job.progress})` }} /></span>
      {job.left ? <span>{job.left}</span> : null}
      <button type="button" className={o.tbtn} onClick={() => cancelJob()}>Cancel</button>
    </div>
  );
}
