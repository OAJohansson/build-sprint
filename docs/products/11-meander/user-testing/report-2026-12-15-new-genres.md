# User test: Meander, music map at 69 genres, 2026-12-15

**Persona:** Sam, a curious self-learner who wants the big picture before reading (here a house fan with headphones on)
**Method:** simulated (user-tester agent), Playwright with Chrome, laptop 1440×900 and phone 390×844 with touch
**Build:** `claude/11-meander-phase5-spin-globe-1d8421` at 5e5bad6
**Shots:** `shots-2026-12-15/`

The PM saved this report because the tester agent can't write report files.

## Verdict

"The classical chain finally makes sense: Baroque, Classical, Romantic, the 20th century, then Minimalism, which hands off to ambient. And the house neighbourhood is my world, mapped. I'd open it again next week. Some new genres are dead ends, though: Latin pop has one thread, and cumbia and Hindi film music have no roots at all, so the 'where did it come from' question stops there."

## Eval bars

| Bar | Result | Evidence |
|---|---|---|
| **S1:** any genre reachable from first open in ≤ 2 actions, 5 of 5 sampled, including 2 new ones | **Pass, 6 of 6** on the laptop (pick the group, then the genre): Eurodance, Latin pop, Bebop, Trip hop, Minimalism and Pop music each opened the right card. On the phone it takes 1 tap plus a swipe. Caveats: Eurodance and Trip hop sit below the fold in the Electronic list, but their names are on the globe. Starting from a Philosophy first open adds 2 actions. | `s2-electronic-group.png`, `s6-3-bebop-in-list.png` |
| **S8:** timeline from 1600, pre-1900 band compressed, no label overlaps | **Pass, with notes.** 69 rows with 0 name overlaps and 0 tick overlaps. 1600 to 1900 takes 91 px, 13 times more compressed than 1900 to 1940. Notes: no break mark on the axis; the "Earlier" heading disappears when a card is open (F4); Regional Mexican is drawn as a solid bar from 1600 (F2). | `s3-tl-0.png`, `s3-triphop.png`, `s8-phone-top.png` |

## Jobs

| Job (from persona) | Score (1–5) | Why |
|---|---|---|
| See the whole shape at a glance | 4 | Nine groups, including Classical, and the timeline places everything from 1600. The Electronic list runs below the fold. |
| See what's connected nearby, to switch | 4 | House (17 links) and Jazz (18) are rich. Latin pop (1), cumbia (2), Hindi film music (2) and Regional Mexican (2) are thin. |
| Short summary to decide whether to dig in | 5 | Taglines, "Listen for" and "Start with" are clear and short, and the record search opens in one click. |

## Scenarios

| # | Scenario | Result | Taps and time | Main issue |
|---|---|---|---|---|
| 1 | Classical's five periods, and the handoff to electronic | Pass | 8 clicks, about 3 min | Romantic shows only "reacted against" Classical. That it also grew out of Beethoven appears only on hover. |
| 2 | House's neighbours, and deep house vs tech house | Pass | 5 clicks, about 2.5 min | Some names are crossed by threads. Tech house's "laid-back, subtle feel" blurs into deep house. |
| 3 | Ragtime and swing on the timeline, then scroll to trip hop | Pass | about 1.5 min | Trip hop's neighbours are scrolled out of view, and the laptop card doesn't list them. |
| 4 | Jazz with its 18 neighbours | Struggle (minor) | about 1 min | All 18 names are readable, with 0 overlaps, but threads run through 5 of them and one "fused with it" sits between two names. |
| 5 | Links from cumbia and from J-pop | Pass | 4 clicks | Cumbia has 2 links, both "fused with", and nothing about where it came from. There is no J-pop to K-pop link. |
| 6 | Phone: open Bebop from the group list and play a landmark record | Pass | about 40 s | No Charlie Parker record under Start with. |
| 7 | Wrong-belief check | 2 of 3 beliefs partly wrong from the globe or timeline alone | | See F2 and F3. |

**Wrong beliefs formed:**
1. "Regional Mexican is as old as Baroque." Wrong. The timeline draws its 16th–19th century roots as a solid bar (F2).
2. "Reggae grew out of jazz." Overstated: the card says reggae's precursors drew on jazz (F3).
3. "Romantic music was a rejection of Classical." Half right: the hover adds that it also grew out of Beethoven (F3).

## Findings

| ID | Severity | What happened | Suggestion |
|---|---|---|---|
| F1 | major | Five new genres are near dead ends. Latin pop has 1 link; cumbia and Hindi film music have 2, all "fused with", with no ancestor; regional Mexican has 2. There is no J-pop to K-pop link. | Add origin links where the sources allow, or say on the card that the roots aren't on the map. |
| F2 | major (wrong belief) | Regional Mexican's start in 1600 is drawn as a solid bar, while cumbia's roots back to 1600 are dashed. | Draw its 1600 start as dashed roots. |
| F3 | minor | Some ring relation words overstate the link: reggae "grew out of" jazz, and Romantic only "reacted against" Classical. | Use "drew on it" for precursor links, and give Romantic both relations. |
| F4 | minor | With a card open, the "Earlier" heading disappears. The laptop card has no list of neighbours (the phone has "One thread away"). | Keep the heading, and add "One thread away" to the laptop card. |
| F5 | minor | Threads run through 5 of Jazz's 18 names, and one relation word reads as belonging to either of two names. House has the same problem. | Keep each relation word attached to its own name. |
| F6 | polish | The Electronic list (20 items) runs below the fold at 900 px. | Two columns, or "+N more". |
| F7 | polish | No Charlie Parker record under Bebop's Start with. All three tech house picks date from 2018–21. | Backlog. |
| F8 | polish | Baroque, Classical and Romantic show no visible bar on the laptop timeline. | Put the names after the bar in the compressed band. |

## Guardrails

- **Contrast:**
  - Dimmed timeline rows are 3.14:1, by design but under 4.5.
  - Era headings are 4.57:1, and globe names 5.55:1 or more.
- **Accuracy:** 25 reasons were spot-read, and none contradicted its card. Two to look at:
  - French house "grew out of" tech house.
  - The J-pop ← synth-pop reason calls technopop "a J-pop style of the 1970s and 80s", while the card dates J-pop from the 1990s.
- **Phone targets:** genre rows are 346×64. The "Start here" Wikipedia link is 62×42, under 44 px.

## Value and progress

- **Earns its place:** the classical chain into ambient, the house neighbourhood, the "Start with" searches and the timeline.
- **Would bring Sam back:** a "trace back" path from any genre to its oldest ancestor, and a "groups explored" strip under Genre groups.
