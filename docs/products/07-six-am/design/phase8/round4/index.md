# Phase 8 design round 4: Unfold, after critic round 3 (7/10)

Define (decision 0028), round 4. Same screens and file names as round 3, plus
`1-listen-3b-unsure-not-selected` (`?s=l-unsure2`). The critic's round-3 gaps are fixed as the PM directed. 1440 × 900 and 1280 × 800. It is not scored here: the PM sends these
shots to `design-critic`. **All copy is draft** (table below), for the owner to rewrite at review.

**Open:** `prototype.html` in Chrome. The bar at the bottom switches state; the URL is
`?s=<state>`, plus `&data=worst` for long names and big sizes, and `&shot=1` to hide the bar.
Nothing plays. Taps change hear only / mute, the Melody & FX view, Make's open row and the
"A plays" menu.

## Screens and shots

Each shot is `<name>-1440.png` and `<name>-1280.png`. Worst-case data is in `-worst-1280.png`
(marked ★).

| # | Screen / state | `?s=` | Shot |
| --- | --- | --- | --- |
| 1.1 | Listen, ready: Kick heard alone, Held / Struck | `l-ready` | `1-listen-1-ready` |
| 1.2 | Splitting: the drum sub-lanes fill and say "waiting for the split…"; Drums says "splitting: about 6 s left"; "The loop keeps playing" | `l-split` | `1-listen-2-splitting` |
| 1.3b | Unsure part, not selected: dashed edge plus a neutral line, no amber | `l-unsure2` | `1-listen-3b-unsure-not-selected` |
| 1.3 | Unsure part (selected): Claps & snares "Not sure: the claps are quiet here and the hats leak in." (wraps), dashed block | `l-unsure` | `1-listen-3-unsure` ★ |
| 1.4 | Melody & FX as Centre / Wide (Wide heard alone) | `l-cw` | `1-listen-4-centre-wide` |
| 1.5 | Melody & FX as Low / Mid / High (Low: "under 250 Hz, without the bass") | `l-lmh` | `1-listen-5-low-mid-high` |
| 1.6 | No WebGPU: Low / Mid / High band, "mostly the kick · rough"; Drums says "Rough: split by pitch, not by drum" (H8) | `l-rough` | `1-listen-6-no-webgpu` |
| 1.7 | Listen while a song you own splits: the job sits in the app bar, with Cancel | `l-job` | `1-listen-7-while-own-song-splits` ★ |
| 2.1 | Make, Kick row: the compare beside Play, A second line "just the kick" (H4) | `m-kick` | `2-make-1-kick` |
| 2.2 | Make, Closed hat row: A "hats & shakers (all the high sounds together)" (H5); the same on Open hat, Shaker / percussion, Ride | `m-hats` | `2-make-2-closed-hat-row` ★ |
| 2.3 | Make, drums not split yet: A "all the drums, until they’re split (about 6 s)" | `m-wait` | `2-make-3-not-split-yet` |
| 2.4 | Make, Melody: A "held sounds", ▾ attached to A to change it | `m-mel` | `2-make-4-melody-held` |
| 2.5 | Make, Melody: the "A plays" menu open (whole part, then the three aids) | `m-menu` | `2-make-5-melody-menu` |
| 3.1 | All tracks, Songs you own empty: "Choose a file" outlined beside the heading, drop zone | `o-empty` | `3-own-1-empty` |
| 3.2 | Drag-over: the whole page is the drop target | `o-drag` | `3-own-2-drag-over` |
| 3.3 | Whole-song split in progress: row with %, time left, Cancel (tempo and key already found) | `o-split` | `3-own-3-splitting` ★ |
| 3.4 | Kept list in the same column grid as SoundCloud; Size in the last column; Remove shown on the hovered row only | `o-kept` | `3-own-4-kept` |
| 3.5 | Remove, confirmed in place: "Frees 388 MB; your original file stays where it is" · Keep / Remove | `o-remove` | `3-own-5-remove-confirm` ★ |
| 3.6 | An owned song open in Listen: no Deck, "Your file", sub-lanes across the whole song, any section loopable ("Click a section to loop it", Loop on hover) | `l-owned` | `3-own-6-open-in-listen` ★ |

## Round 4: removed first

1. **The "Deck on" dot and its word, everywhere (dropped, not explained).** The play button already
   shows whether the song plays, and an owned song now shows nothing about the Deck. The live
   Deck setting stays where it is today, outside these screens.
2. Amber on caveats. Amber (gold) now means only "selected" or "loop". "Not sure", "Waiting for
   the split…", "(rough)" and Make's not-split line are neutral.
3. The % in the own-song progress cell; it keeps "2 min left" (the % stays in the aria-label).
4. The heading-line drop hint in the empty state (the drop box says it).
5. The A menu's three group headings (thin dividers instead) and its long glosses ("all of it",
   "the middle", "the sides").
6. The loop chip's times ("Loop: Drop 1, 33–48 ×"), so "1:10 · in Drop 1" stays at 1280.
7. Fixed column widths in the songs table: Track takes the spare width (no truncation at 1440).

## Round 4: added (each with the reason)

1. "Only this" beside the headphones on the selected or hovered row (also on keyboard focus; the
   tooltip says "Hear only Kick (press again to hear everything)"). A beginner needs words for
   what the icon does.
2. "49" where the loop ends, on the ruler's bar-number line: the user needs to see where the loop
   stops.
3. A second Unsure shot with the row not selected: it shows that unsure is the dashed edge plus
   the line, not the colour.
4. The heading count "2 kept · 1 splitting · 517 MB": the user sees what is still working.

Type: every secondary text is at least 13 px, one contrast step up again (`--dim` #b8aa94,
`--mute` #cfc2ac). Row names are 14 px ink and family names 15 px medium, a clear step above their
13 px gloss. Make: the A menu hangs from A's left edge and stays inside the main column (the title
is capped at 360 px, so the compare sits further left); options are 13 px; the chord card says
"Six AM’s guess".

**"1 row to fill by ear" is true for this data:** Shaker / percussion is already filled by ear
(cream hits, made by the user), and only Ride is open. If both were empty the live rule would say
2 rows; the prototype data has one.

Out of scope, untouched: Make's density, its row names and tabs (T264).

## Skills run before this critic pass

- **emil-design-eng:** the menu's origin moved to top-left to match its new anchor (160 ms
  ease-out from scale .97, none under reduced motion); "Only this" appears with no motion (display
  on hover / focus / selected).
- **web-design-guidelines:** "Only this" and mute show on `:focus-within` as well as hover; the
  progress keeps its number for screen readers (`aria-label="Splitting, 41%, 2 min left"`); the
  menu groups are separated by `<hr>` (no headings that read as items); the 13 px floor is met.
- **break-ui** (`&data=worst`, 1280 × 800): an 80-character owned file name in Listen next to
  "4:02 · in Drop 2" (the title shrinks, and the position and loop stay); the owned drums gloss
  wrapped to three lines (now "the whole kit"); Make's header with a 90-character title and the
  longest A label ("hats & shakers (all the high sounds together)") fits at 1280; the menu stays
  inside the main column at 1280.

## Copy changes in round 4 (draft copy)

| Where | Text |
| --- | --- |
| Listen, hear-only | Only this (tooltip: Hear only {part} (press again to hear everything)) |
| Listen, loop chip | Loop: Drop 1, 33–48 × |
| Listen, ruler | 49 (loop end) |
| Make, A menu | Whole melody & FX · all of it / Held sounds · pads, chords, risers / Struck sounds · stabs, plucks, hits / Centre · the middle / Wide · the sides / Low · under 250 Hz / Mid · 250 Hz–2.5 kHz / High · over 2.5 kHz / Listening aids: sorted by sound, not instrument |
| Make, chord card | Six AM’s guess |
| Songs you own heading | {n} kept · {n} splitting · {size}, on this computer, never uploaded |
| Splitting cell | Splitting ▬ 2 min left · Cancel |

All other strings as in `../round3/index.md` and `../round2/index.md`.
