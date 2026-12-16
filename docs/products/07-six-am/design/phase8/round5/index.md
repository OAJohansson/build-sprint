# Phase 8 design round 5 (last): Unfold, after critic round 4 (8/10)

Define (decision 0028), round 5, the last design round. Same file names as round 4, plus
`3-own-5b-removed` (`?s=o-removed`). The critic's round-4 gaps are fixed as the PM directed. 1440 × 900 and 1280 × 800. It is not scored here: the PM sends these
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
| 3.5b | After Remove: "Removed No Way Back (own copy) · 388 MB freed · Undo" in place of the row | `o-removed` | `3-own-5b-removed` |
| 3.5 | Remove, confirmed in place: "Frees 388 MB; your original file stays where it is" · Keep / Remove | `o-remove` | `3-own-5-remove-confirm` ★ |
| 3.6 | An owned song open in Listen: no Deck, "Your file", sub-lanes across the whole song, any section loopable ("Click a section to loop it", Loop on hover) | `l-owned` | `3-own-6-open-in-listen` ★ |

## Screens for the canvas (1440 × 900, for the owner's sign-off)

1. `1-listen-3b-unsure-not-selected-1440.png`: Listen with nothing soloed, only the loop lit, one part unsure
2. `1-listen-1-ready-1440.png`: Kick heard alone ("Only this")
3. `1-listen-2-splitting-1440.png`: drums splitting while the loop plays
4. `1-listen-4-centre-wide-1440.png`: Melody & FX as Centre / Wide
5. `1-listen-5-low-mid-high-1440.png`: Melody & FX as Low / Mid / High
6. `1-listen-6-no-webgpu-1440.png`: no WebGPU, rough bands
7. `2-make-1-kick-1440.png`: Make, A = just the kick
8. `2-make-2-closed-hat-row-1440.png`: Make, A = hats & shakers (all the high sounds together)
9. `2-make-3-not-split-yet-1440.png`: Make before the split is ready
10. `2-make-5-melody-menu-1440.png`: Make Melody, choosing what A plays
11. `3-own-1-empty-1440.png`: Songs you own, empty
12. `3-own-3-splitting-1440.png`: a whole song splitting
13. `3-own-5-remove-confirm-1440.png`: Remove, confirmed in place
14. `3-own-5b-removed-1440.png`: after Remove, with Undo
15. `3-own-6-open-in-listen-1440.png`: an owned song in Listen (no Deck, any section loopable)

## Round 5: removed first

1. The note in the Kick lane ("Drums are split only inside the loop…"), and the splitting and
   no-WebGPU notes there. Each is now the Drums row's gloss while it applies: "Split only inside
   the loop. Move the loop to split another part." / "Splitting: about 6 seconds left. The loop
   keeps playing." / "This browser can’t run the drum split, so these are rough pitch bands."
2. Full brightness outside the loop. With nothing soloed, lanes outside the loop sit at the same
   quiet level as in the soloed states; only the loop is lit.
3. The paler fill on the unsure block: it has the same fill as its neighbours, and only the dashed
   edge shows the doubt.
4. The gold name on the soloed row (now normal colour). The lit "Only this" pill and the lane show
   the selection; "Only this" shows on other rows on hover or focus.
5. Make's loop chip on the tab line, and the left-hung compare. Make's header now matches Listen:
   play, "1:10 · in Drop 1", then A/B, then "Loop: Drop 1, 33–48 ×", right-aligned against the
   Listen / Make switch.
6. The tall one-column A menu that covered the chord cards.

## Round 5: added (each with the reason)

1. The after-Remove row "Removed {song} · {size} freed · Undo" (`3-own-5b-removed`): removing
   kept parts can be undone for a moment, and the user needs to see it worked.
2. A tick on the current choice in the A menu. The menu opens to the right from A's left edge,
   in one line per group (Whole · Held / Struck · Centre / Wide · Low / Mid / High), so it stays
   over the header, chords and Mentor space and never covers the question and answer cards.

## Skills run before this critic pass

- **emil-design-eng:** the menu keeps its top-left origin (160 ms ease-out from .97, none under
  reduced motion); the selection change on a row is colour only, with no motion.
- **web-design-guidelines:** the Removed row is `role="status"` with Undo as a button; the
  menu items stay `menuitemradio` with `aria-checked`, and the tick is `aria-hidden`; the
  dashed-edge doubt keeps its sentence (colour isn't the only signal).
- **break-ui** (`&data=worst`, 1280 × 800): Make's matched header overflowed the Listen / Make
  switch with a 90-character title and the longest A label (fixed: A's second line wraps to two
  lines, tighter gaps, the title shrinks first); the taller header pushed the Mentor line under
  the bottom bar (fixed: row height follows the window); the menu fits within 1280.

## Copy changes in round 5 (draft copy)

| Where | Text |
| --- | --- |
| Listen, Drums gloss | Split only inside the loop. Move the loop to split another part. · Splitting: about 6 seconds left. The loop keeps playing. · This browser can’t run the drum split, so these are rough pitch bands. |
| Make, header | 1:10 · in Drop 1 · Loop: Drop 1, 33–48 × |
| After Remove | Removed {song} · {size} freed · Undo |
| Heading after Remove | 1 kept · 129 MB, on this computer, never uploaded |

All other strings as in rounds 2–4 (`../round4/index.md`, `../round3/index.md`, `../round2/index.md`).
