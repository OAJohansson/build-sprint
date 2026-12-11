# Phase 8 design round 3: Unfold, after critic round 2 (5/10)

Define (decision 0028), round 3. Same screens and file names as round 2 (`../round2/`), with the
critic's round-2 gaps fixed as the PM directed. 1440 × 900 and 1280 × 800. It is not scored here: the PM sends these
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
| 1.3 | Unsure part: Claps & snares "Not sure: the claps are quiet here and the hats leak in." (wraps), dashed block | `l-unsure` | `1-listen-3-unsure` ★ |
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

## Round 3: removed first

1. The "Only Kick" hear chip in Listen. The lit row says it (gold name, lit headphones, the other
   lanes dim). It isn't the only way back: pressing the lit headphones again, or Escape, plays
   everything.
2. The mute speaker shown on every row. **Pick: icons, not words.** Headphones (hear only) always
   show; the mute speaker shows on row hover or keyboard focus, and stays while that row is muted.
3. The loop's side borders (including the line at bar 49). The loop is now a gold line under the
   ruler plus the tint, and the playhead starts below the ruler with a small marker, so it never
   crosses a section name.
4. Make: the A/B pill in the bottom bar, the "A plays …" context sentence (it repeated A), and the
   separate "Held sounds ▾" control. The loop chip moves from Make's header to the tab line.
5. Truncation (ellipsis) on every caveat. Caveats now wrap.
6. All tracks: the second table (now one table, one column grid) and the always-visible Remove.

## Round 3: added (each with the reason)

1. Lit blocks inside the loop, with every block fill raised about two steps. The user needs to see
   what's playing now; Melody & FX and Vocals were barely visible.
2. The compare as one large control beside Play. A's second line says what A plays ("just the
   kick"; "hats & shakers (all the high sounds together)"; "all the drums, until they’re split";
   "held sounds"). The user compares all the time, and H4 / H5 need the label to be honest.
3. A ▾ attached to A on Melody / FX: the user needs to pick which view A plays (H4).
4. "Choose a file", a quiet outlined button beside the Songs you own heading: the keyboard way in
   that the critic found hidden.

Also (no new elements): secondary text is one contrast step up (`--dim` #958a7a → #aa9c88,
`--mute` → #c2b49e) and 13 px. The caveats are plain sentences: "Drums are split only inside the
loop. Move the loop to split another part." / "Splitting the drums: about 6 seconds left." /
"The loop keeps playing while the drums split." / "This browser can’t run the drum split, so
these are rough pitch bands." The label column is 320 px so the glosses fit. Make's drum rows get
taller so the empty band at 1440 closes (it's gone at 1280; about 20 px is left at 1440).

Kept as directed: the plain glosses, "Listening aids: sorted by sound, not instrument", "kept on
this computer, never uploaded", Make's six drum rows and Melody / FX tabs (L278). "1 row to fill
by ear" is right: Shaker / percussion is already filled by ear, and only Ride is open, at both
sizes. Make's density (knobs, Mentor, mute / solo) is untouched (PM's backlog).

## Skills run before this critic pass

- **emil-design-eng:** the menu now opens down from the attached ▾ (top origin, 160 ms ease-out,
  from scale .97, none under reduced motion); the compare buttons get press feedback; the mute
  icon is revealed with opacity only, with no motion.
- **web-design-guidelines:** the hover-revealed mute and Remove also show on `:focus-within`, so
  they're reachable by keyboard; the ▾ has `aria-label="Change what A plays"`,
  `aria-haspopup`, `aria-expanded`; the not-split line in A is `role="status"`; Escape closes the
  menu, then leaves solo.
- **break-ui** (`&data=worst`, 1280 × 800): the wrapped unsure caveat had pushed Vocals off
  screen (fixed: tighter row padding, rows sized to their content); Make's rows had overflowed the
  Mentor line at 800 px (fixed: row height follows the window); the long title shrinks first in
  Make's header (the compare keeps its width); the `a.mp3` row with no analysis shows dashes in
  the shared grid; the 1.2 GB / 58 min rows fit.

## Copy changes in round 3 (draft copy)

| Where | Text |
| --- | --- |
| Listen, Drums row | the whole kit · Splitting the drums: about 6 seconds left. · the whole kit, split for the whole song (owned) |
| Listen, lane notes | Drums are split only inside the loop. Move the loop to split another part. · The loop keeps playing while the drums split. · This browser can’t run the drum split, so these are rough pitch bands. |
| Listen, unsure | Not sure: the claps are quiet here and the hats leak in. |
| Listen, waiting | Waiting for the split… |
| Listen, bands | mostly the kick (rough) · mostly claps and snares (rough) · mostly hats and shakers (rough) |
| Listen, icon titles | Hear only {part} (again to hear everything) · Mute {part} |
| Make, compare | A · Original / just the kick · claps & snares · hats & shakers (all the high sounds together) · all the drums, until they’re split (about 6 s) · held sounds — B · Mine / your {sound} · your chords |
| Make, ▾ | Change what A plays (label) |
| All tracks | Songs you own · {n} · {size}, kept on this computer, never uploaded · Choose a file · or drop one anywhere on this page · Size |
| Empty state | Drop an MP3, WAV or AIFF here. · Six AM finds the tempo, key and sections, splits the whole song once, and keeps the parts on this computer. Nothing is uploaded. |
| Remove confirm | Remove this song and its split parts? That frees {size}. Your original file stays where it is. · Keep · Remove |

All other strings as in `../round2/index.md`.
