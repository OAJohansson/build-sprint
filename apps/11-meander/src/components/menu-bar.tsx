"use client";

// The header's view switch (#38): Globe and Timeline as quiet text buttons, the current one underlined. Topics and
// Your thread live in the side menu (L67). The phone's first view is its list under the globe, named for the field.
import type { Nav, View } from "./meander";

export function MenuBar({ nav, phone = false }: { nav: Nav; phone?: boolean }) {
  // Desktop: switch the view and keep the open school. Phone: one screen at a time, so go to that view's list.
  const go = (v: View) => () => {
    if (phone) nav.overview();
    nav.showView(v);
  };
  return (
    <nav className="menu" aria-label="View">
      <div className="views" role="group" aria-label="View">
        <button type="button" className="mi" aria-pressed={nav.view === "globe"} onClick={go("globe")}>{phone ? nav.field.words.listMenu : "Globe"}</button>
        <button type="button" className="mi" aria-pressed={nav.view === "timeline"} onClick={go("timeline")}>Timeline</button>
      </div>
    </nav>
  );
}
