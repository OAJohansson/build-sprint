"use client";

// Fidelity round (design round 6, T285): A / B sits in the same place on every Make tab, in the track
// head beside Play. Each tab still renders its own A / B (its own words and menu); this portal puts it
// in the head's slot. Without a slot (a dev page) it renders where it stands.
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const AbSlot = createContext<HTMLElement | null>(null);

/** Why B can't play yet ("in 28 s", "press Play", "building"), null once the loop is in memory. */
export const BWait = createContext<string | null>(null);

/** B's label: greyed out, it says what it waits for, on the button itself (owner, 23 Dec: "the B doesn't work"). */
export function BLabel({ off, children }: { off: boolean; children: ReactNode }) {
  const wait = useContext(BWait);
  return <>{off && wait ? `B · ${wait}` : children}</>;
}

export function InHead({ children }: { children: ReactNode }) {
  const slot = useContext(AbSlot);
  return slot ? createPortal(children, slot) : <>{children}</>;
}
