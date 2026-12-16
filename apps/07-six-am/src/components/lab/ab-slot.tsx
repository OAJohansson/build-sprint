"use client";

// Fidelity round (design round 6, T285): A / B sits in the same place on every Make tab, in the track
// head beside Play. Each tab still renders its own A / B (its own words and menu); this portal puts it
// in the head's slot. Without a slot (a dev page) it renders where it stands.
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const AbSlot = createContext<HTMLElement | null>(null);

export function InHead({ children }: { children: ReactNode }) {
  const slot = useContext(AbSlot);
  return slot ? createPortal(children, slot) : <>{children}</>;
}
