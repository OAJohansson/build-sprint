"use client";

// OR8-4: what Make is for and in which order, one short step at a time, the first time it opens. It sits in the
// page, never over it; Skip ends it for good and Settings brings it back.
import { useState } from "react";
import { useLocalStorage } from "@/lib/use-local-storage";
import s from "./lab.module.css";
import a from "./all.module.css";

export const GUIDE_KEY = "six-am:make-guide:v1";
const STEPS: [title: string, text: string][] = [
  ["Pick a section", "Click a part of the song in the strip at the top, and press Play to hear it. When the loop has filled, Six AM builds each layer of it, one after another."],
  ["Compare", "Once the first layer is built, switch between A, the original, and B, what Six AM built. Turn a layer off to leave it out of both."],
  ["Adjust what sounds wrong", "Press Adjust on a layer to change its sound with a few knobs. You don't have to: every layer starts as close as Six AM can get it."],
  ["Build the whole song", "The gold button saves the layers and lays them out over the song in the Studio, where you can move things around."],
];

export function Guide() {
  const [done, setDone] = useLocalStorage<boolean>(GUIDE_KEY, false);
  const [i, setI] = useState(0);
  if (done) return null;
  const last = i === STEPS.length - 1, [title, text] = STEPS[i];
  return (
    <section className={a.guide} aria-label="How Make works">
      <div aria-live="polite">
        <b>{title}</b>
        <p>{text}</p>
      </div>
      <span className={a.count}>{i + 1} of {STEPS.length}</span>
      {last ? null : <button type="button" className={a.skip} onClick={() => setDone(true)}>Skip</button>}
      <button type="button" className={s.ghost} onClick={() => (last ? setDone(true) : setI(i + 1))}>{last ? "Got it" : "Next"}</button>
    </section>
  );
}
