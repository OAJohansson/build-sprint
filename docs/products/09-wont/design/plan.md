# Wonty design plan, 17 Dec → canvas sign-off

Why this page: we agreed on an order on 10 Dec (brief and mood board, character, style tiles,
screens, lock the system), then spent nine rounds inside "character" and started on expressions
without a stop line. Each step below has one output, one owner decision and a "done when", so we
know when to move on. Closed test is about 15 Jan (L42), so design should be done by about 31 Dec
to leave two weeks to build.

| # | Step | Output | Owner decides | Done when | Target |
|-|-|-|-|-|-|
| 1 | **Close the character** | A one-page sheet: Wonty in the bowl (neutral), Wonty standing out of it, the Snug icon, the rules (L48–L51: when he's in or out, deadpan, what never changes) | Approve the sheet | Sheet approved. No more expressions here: each one is drawn when a screen needs it (step 4) | 18 Dec |
| 2 | **Style tiles** | Three tiles, each the same small piece of the Today screen with Wonty: colour (the app's primary colour, so the bowl band follows it), type, spacing, corners, how he sits on a screen | Pick one tile | One tile picked; band colour settled | 20 Dec |
| 3 | **Screen list** | The MVP screens from `mvp-v2.md`, each with its job and the Wonty moment it needs (`moments.md` trimmed to those) | Cut or add screens | List agreed; 4–5 key screens marked to design first | 20 Dec |
| 4 | **Key screens** | The key screens in the picked style: probably Today, logging a habit, the comeback, onboarding's first screen, insights. Wonty's moments drawn here, only the ones these screens use. Components (buttons, rows, sheets) drawn out of the screens, not before | Comment as we go | Key screens look right together on a phone | 27 Dec |
| 5 | **Canvas sign-off** (decision 0028) | The key screens on a Claude Design canvas; you comment in place; open questions get quick mockup options | Approve the canvas | Canvas approved | 30 Dec |
| 6 | **Lock the system** | Tokens (colour, type, spacing, radius, motion) and the components the screens used, written down for the build; the logo lockup and wordmark for the store listing | Nothing new; it follows from 5 | Written into the `wonty` repo's design files | 31 Dec |

The rest of the screens (settings, weekly look-back, errors) are drawn during the build from the
locked system, and reviewed in the first working version.

**Rules for every step:** you see every round (L47); the critic checks craft only, never taste;
anything we park goes in `backlog.md` with the step it belongs to.
