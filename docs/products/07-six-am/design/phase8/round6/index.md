# Phase 8 design round 6: Unfold, simplified (before the build)

A simplification pass after the owner's round-5 feedback (L309): "It feels busy. Simplify
anything you can without removing any functionality… if we need text describing it, maybe behind
a hover." Every function from round 5 is still here. The rule for this pass: **labels and live
status the user acts on stay visible. Explanations of how or why move behind hover and keyboard
focus. Anything said twice is removed.** Not scored here: the PM sends these shots to
`design-critic`. **All copy is draft** (table at the end), for the owner to rewrite at review.

**Open:** `prototype.html` in Chrome. The bar at the bottom switches state; the URL is
`?s=<state>`, plus `&data=worst` for long names and big sizes and `&shot=1` to hide the bar.
New in round 6: `&tip=<key>` opens one tooltip for a shot, and `&hover=<part>` shows a Listen row as
hovered. Hover anything with a dotted underline, a lane name or an icon to see its tooltip (500 ms
the first time, then instant; at once on Tab focus; Esc closes it).

**On-screen words** (visible words in the main area at 1440, counted from the rendered page):

| Screen | Round 5 | Round 6 |
| --- | --- | --- |
| Listen, nothing soloed (`1-listen-3b`) | 138 | 71 |
| Make, Kick row (`2-make-1`) | 205 | 119 (129 with the hover-only Mute / Solo) |

## Screens and shots

Same list and file names as round 5. Each shot is `<name>-1440.png` and `<name>-1280.png`.
Worst-case data is in `-worst-1280.png` (marked ★). New: `-tip-1440.png` shots show the text that
moved behind hover, so the critic can check that it is still there.

| # | Screen / state | `?s=` | Shot |
| --- | --- | --- | --- |
| 1.1 | Listen, ready: Kick heard alone, Held / Struck | `l-ready` | `1-listen-1-ready` ★ |
| 1.2 | Splitting: Drums says "splitting, 6 s left" under its name; the sub-lanes fill | `l-split` | `1-listen-2-splitting` |
| 1.3b | Unsure part, not selected: dashed block, and "unsure" (dotted underline) under Claps & snares | `l-unsure2` | `1-listen-3b-unsure-not-selected` |
| 1.3 | Unsure part, selected (hear only) | `l-unsure` | `1-listen-3-unsure` ★, `1-listen-3-unsure-tip-1440` |
| 1.4 | Melody & FX as Centre / Wide (Wide heard alone) | `l-cw` | `1-listen-4-centre-wide` |
| 1.5 | Melody & FX as Low / Mid / High (Low heard alone) | `l-lmh` | `1-listen-5-low-mid-high`, `1-listen-9-aids-tip-1440` |
| 1.6 | No WebGPU: Low / Mid / High band, striped; "rough" under Drums | `l-rough` | `1-listen-6-no-webgpu`, `1-listen-6-no-webgpu-tip-1440` |
| 1.7 | Listen while a song you own splits: the job in the app bar, with Cancel | `l-job` | `1-listen-7-while-own-song-splits` ★ |
| 1.8 | New: a row under the pointer shows Mute and "Only this", and its name tip | `l-unsure2&hover=hats&tip=hats` | `1-listen-8-row-hover-1440` |
| 2.1 | Make, Kick row: "A · Original kick" / "B · Mine" | `m-kick` | `2-make-1-kick` ★, `2-make-6-ear-tip-1440` |
| 2.2 | Make, Closed hat row: "A · Original hats & shakers" (H5 sentence on hover) | `m-hats` | `2-make-2-closed-hat-row` ★, `2-make-2-closed-hat-row-tip-1440` |
| 2.3 | Make, drums not split yet: "A · Original drums for now" | `m-wait` | `2-make-3-not-split-yet` ★, `2-make-3-not-split-yet-tip-1440` |
| 2.4 | Make, Melody: "A · Original held sounds ▾" | `m-mel` | `2-make-4-melody-held` |
| 2.5 | Make, Melody: the A menu, a fixed three-column grid ending at the main column | `m-menu` | `2-make-5-melody-menu` ★ |
| 3.1 | All tracks, Songs you own empty: "Choose a file" beside the heading, drop zone | `o-empty` | `3-own-1-empty` |
| 3.2 | Drag-over: the whole page is the drop target | `o-drag` | `3-own-2-drag-over` |
| 3.3 | Whole-song split in progress: row with bar, time left, Cancel | `o-split` | `3-own-3-splitting` ★ |
| 3.4 | Kept list; Remove on the hovered row only | `o-kept` | `3-own-4-kept`, `3-own-4-kept-tip-1440` |
| 3.5b | After Remove: "Removed No Way Back (own copy) · Undo"; the heading's total already shows the smaller size | `o-removed` | `3-own-5b-removed` |
| 3.5 | Remove, confirmed in place | `o-remove` | `3-own-5-remove-confirm` ★ |
| 3.6 | An owned song in Listen: no Deck, "Your file", any section loopable (Loop on hover) | `l-owned` | `3-own-6-open-in-listen` ★ |

## Round 6: removed first

### Describing text

| Where | Old text | What happened |
| --- | --- | --- |
| Listen, Drums | Split only inside the loop. Move the loop to split another part. | Hover on "Drums" (the empty sub-lanes outside the loop already show it) |
| Listen, Drums (splitting) | Splitting: about 6 seconds left. The loop keeps playing. | Shortened to live status "splitting, 6 s left"; "The loop keeps playing…" moved to hover (the moving playhead shows it) |
| Listen, Kick / Claps / Hats (splitting) | Waiting for the split… (three times) | Removed: said three times, and the filling blocks and greyed buttons show it |
| Listen, Drums (no WebGPU) | This browser can’t run the drum split, so these are rough pitch bands. | The word "rough" stays visible (H8); the sentence moved to hover and focus |
| Listen, band lanes (no WebGPU) | mostly the kick (rough) · mostly claps and snares (rough) · mostly hats and shakers (rough) | Moved to hover on each band name; Drums' "rough" and the striped blocks keep it visible |
| Listen, Claps & snares (unsure) | Not sure: the claps are quiet here and the hats leak in. | The word "unsure" stays visible with the dashed block (H5); the sentence moved to hover and focus (also on the dashed block) |
| Listen, every lane | the whole kit · the low thump on the beat · the hits on 2 and 4 · hi-hats, shakers, rides · the low line · chords, leads, pads, effects · long sounds: pads, chords, risers · short sounds: stabs, plucks, hits · what sits in the middle · what spreads left and right · under 250 Hz, without the bass · 250 Hz to 2.5 kHz · over 2.5 kHz · singing and chops | Moved to hover on the lane name; screen readers get it as the description of "Hear only …" |
| Listen, views row | Hear it as | Replaced by the label "Listening aids" (H3), which names the control |
| Listen, views row | Listening aids: sorted by sound, not instrument | Moved to hover / focus on "Listening aids" (said twice before) |
| Listen, owned song ruler | Click a section to loop it | Removed: the section lights and says "Loop" under the pointer |
| Listen and Make, header | 1:10 · in Drop 1 | "1:10": the loop chip and the ruler already name the section (also fixes the T265 point at 1280) |
| Listen and Make, header | Nora Vale · 124 BPM · key A minor | "124 BPM · A minor": the artist is already in the title, and "key" is clear from "A minor" |
| Make, compare | A · Original / just the kick · B · Mine / your 909 round | One line each, as in today's room: "A · Original kick", "B · Mine" (the sound is on the row and the shelf) |
| Make, compare (hats) | hats & shakers (all the high sounds together) | "hats & shakers"; the part in brackets moved to hover / focus on A (H5: the name never claims "hi-hat") |
| Make, compare (not split) | all the drums, until they’re split (about 6 s) | "drums for now" (H4 still says it falls back); the timing moved to hover / focus on A |
| Make, Melody menu | all of it · the middle · the sides · footer "Listening aids: sorted by sound, not instrument" | Removed: the names say it; "Listening aids" is now the group label over the three aids |
| Make, drum grid | Six AM heard these | Removed: the dashed line and "1 row to fill by ear" already split the rows |
| Make, drum grid | 33–36 of 33–48 | "‹ 33–36 ›", as in today's app (the loop's range is in the header) |
| Make, by-ear line | Six AM can’t hear rides yet, so Ride starts empty and the loop sounds thinner. Some may be on Closed hat. | Moved to hover / focus on "1 row to fill by ear" |
| Make, Ride row | Your turn: listen for a ride and tap it in | Removed: the empty hatched row and "1 row to fill by ear" say it. "Leave empty" moved to the row's own control column |
| Make, shelf | Kick · 20 sounds · 909 · round and short | "Kick" (the button says 20 sounds); "909 · round and short" moved to hover on the sound name |
| Make, Mentor rail | Mentor, on the drums · No questions yet. Ask about the drums: the answer is also pinned at bar 34 on the map. | "Mentor"; the input's "Ask about the drums…" says the rest |
| Make, tabs | Vocals [not yet] | "Vocals" greyed and disabled, with "Not yet" on hover |
| All tracks, own heading | 2 kept · 517 MB, on this computer, never uploaded · or drop one anywhere on this page | "517 MB on this computer"; "Kept in this browser… Nothing is uploaded." on hover / focus; "Or drop a file anywhere…" on hover / focus of Choose a file |
| All tracks, own heading (empty) | none yet | Removed: the drop zone says it |
| All tracks, drop zone | Drop an MP3, WAV or AIFF here. Six AM finds the tempo, key and sections, splits the whole song once, and keeps the parts on this computer. Nothing is uploaded. | "Drop an MP3, WAV or AIFF here" and "Kept on this computer, never uploaded." (the trust line stays at first sight, H7) |
| Drag-over | It’s split once and kept on this computer. Nothing is uploaded. | "Kept on this computer, never uploaded." |
| Remove confirm | Remove this song and its split parts? That frees 388 MB. Your original file stays where it is. | "Remove this song’s parts? Frees 388 MB. Your file stays where it is." |
| After Remove | Removed {song} · 388 MB freed · Undo | "Removed {song} · Undo" (T265); the heading's total shows the new size |
| App bar job | Splitting · name · 41% · bar · 2 min left · Cancel | The % went (the bar shows it; screen readers get it from the progress bar) |

### Visual noise

| Where | What | What happened |
| --- | --- | --- |
| Listen, sub-lanes | The thin coloured rule down the left of each sub-lane | Removed: the indent and darker background already show they belong to the part above |
| Listen, ruler | The gold "49" at the loop's end | Removed: the gold line under the ruler and the chip show the loop |
| Listen, ruler | Gold name on the looped section | Normal colour; the gold line under it marks the loop |
| Listen, every lane | Second text line on every row | One line per lane, except while a status or honest word applies |
| Make, drum rows | Mute / Solo on all six rows | Shown on the open row, on hover or focus, and while on; the empty Ride row has "Leave empty" there instead (Mute / Solo do nothing on an empty row) |
| Make, compare | Two-line buttons | One line each (shorter header, nothing wraps at 1280) |
| Make, tabs | Bordered "not yet" chip | Removed (grey tab instead) |

## Round 6: added (each with the reason)

1. **One tooltip (hover after 500 ms, then instant; at once on keyboard focus; Esc closes it).**
   The user needs the explanations that moved off the screen to still be one hover or Tab away.
   Each text also reaches screen readers through `aria-describedby`.
2. **A dotted underline on the four honest words and labels that have more behind them**
   ("unsure", "rough", "for now", "Listening aids", "1 row to fill by ear", the size on this
   computer). The user needs to know that these words have an explanation behind them. Lane names
   don't get the underline, because they are already clear on their own.
3. **A real button on the loop chip's ×** ("Clear the loop"). The user needs to reach it with a
   keyboard; before, it was only a character.
4. **"Mute" and "Only this" also show when the pointer is over a row's lane**, not only its
   header (T265 leftover). The user aims at the lane, so the controls should answer there.

## Leftovers from round 5 (T265)

- No "388 MB freed" beside Undo: done (`3-own-5b-removed`); the heading's total shows the new size.
- Melody "A plays" menu as a fixed three-column grid whose right edge is the main column's: done
  (`2-make-5-melody-menu`); Whole first, then "Listening aids" over the three aid rows.
- "in Drop 1" in Make's time readout at 1280: removed at every size, Listen too.
- "Only this" on hover / focus: it shows on hover of the header or the lane and on keyboard focus
  (`1-listen-8-row-hover-1440`).

## What we borrowed from comparable apps

- **Logic Pro / GarageBand stem splitter:** the split parts become plain tracks with only a name
  and controls. The explanation is in help tags (hover) and the split dialog, not on the track.
- **Moises:** a stem row is a name, mute and solo, and a level. Nothing else describes it, and the
  stem name does the work. We do the same with one line per lane.
- **Ableton track headers:** Mute, Solo and arm sit on the header, and the explanations live in
  the Info View on hover. That is the model for our tooltip and the hover-only Mute.
- **Spotify local files:** your own files sit in the same list as streamed music with no extra
  explanation. The local-only detail is one setting away. Hence one size line, with the rest on
  hover.

## Skills run before this critic pass

- **emil-design-eng:** the tooltip waits 500 ms the first time and then opens instantly on the
  next element, with a 125 ms opacity and scale change from where it points. There is no motion
  under reduced motion and nothing moves while typing. The A menu grows from its top right, now
  that it hangs from the main column's edge.
- **web-design-guidelines:** each tooltip text is also in `aria-describedby`, and the honest words
  are focusable (`tabindex="0"`), so keyboard and screen-reader users get the same sentence. The
  loop chip's × is now a labelled button. Truncated song names keep the full name for screen
  readers. The split progress is a `progressbar` with a value (the % text is gone). Vocals is
  `aria-disabled`. Esc closes a tooltip before it closes the menu or clears hear-only.
- **break-ui** (`&data=worst`, 1280 × 800, and hover states): the visible "unsure", "rough" or
  status beside the name, together with the "Only this" pill, squeezed "Claps & snares" to
  "Claps &…". Fixed by putting the status on its own short second line. A tooltip opened during
  layout landed in the wrong place; fixed by repositioning it when the page resizes. The 90-character
  title truncates and its full text is on hover. The one-line compare no longer wraps at 1280.

## Copy (draft copy, every string on these screens)

| Where | Text |
| --- | --- |
| App bar | Six AM · Studio · Analyse · ⚙ (tip: Settings) |
| App bar, job | Splitting · {file} · {n} min left · Cancel |
| Track head | ← All tracks · {title} · {BPM} BPM · {key} · {m:ss} · Loop: {section}, {a}–{b} × (tip: Clear the loop) · Listen · Make |
| Track head, owned | Your file · {length} · {BPM} BPM · {key} |
| Listen, ruler / rows | {section} {bar} · Chords est. · Drums · Kick · Claps & snares · Hats & shakers · Bass · Melody & FX · Held · Struck · Centre · Wide · Low · Mid · High · Vocals |
| Listen, row controls | Only this · (tips: Mute / Unmute) |
| Listen, lane-name tips | The whole kit. · The low thump on the beat. · The hits on 2 and 4. · Hi-hats, shakers and rides: all the high sounds together. · The low line. · Chords, leads, pads and effects. · Long sounds: pads, chords, risers. · Short sounds: stabs, plucks, hits. · What sits in the middle, often the lead. · What spreads left and right, often pads. · Under 250 Hz, without the bass. · 250 Hz to 2.5 kHz. · Over 2.5 kHz. · Singing and chops. |
| Listen, Drums tip | Drums are split only inside the loop. Move the loop to split another part. |
| Listen, splitting | splitting, 6 s left (tip: The loop keeps playing while the drums split.) |
| Listen, unsure | unsure (tip: The claps are quiet here and the hats leak in.) |
| Listen, no WebGPU | rough (tip: This browser can’t run the drum split, so these are rough pitch bands.) · Low band · Mid band · High band (tips: Mostly the kick / claps and snares / hats and shakers. Rough: split by pitch, not by drum.) |
| Listen, views | Listening aids (tip: Sorted by how the sound behaves, not by instrument: a guide for your ears, not the real tracks.) · Held / Struck · Centre / Wide · Low / Mid / High |
| Listen, owned ruler | Loop (on hover) |
| Make, tabs | Bass · Drums · Melody · FX · Vocals (tip: Not yet) |
| Make, compare | A · Original kick · A · Original claps & snares · A · Original hats & shakers (tip: All the high sounds together: hi-hats, shakers and rides.) · A · Original drums for now (tip: The kick plays alone once the drums are split, in about 6 s.) · A · Original held sounds ▾ (tip: Change what A plays) · B · Mine |
| Make, A menu | Whole melody & FX · Listening aids · Held sounds, pads, chords, risers · Struck sounds, stabs, plucks, hits · Centre · Wide · Low, under 250 Hz · Mid, 250 Hz–2.5 kHz · High, over 2.5 kHz |
| Make, drum grid | ‹ 33–36 › · Kick 909 round · Claps & snares 909 clap · Closed hat 909 closed · Open hat 909 open · Shaker / percussion Egg shaker · Ride Ride 22 · Mute · Solo · Leave empty |
| Make, by-ear line | 1 row to fill by ear (tip: Six AM can’t hear rides yet, so Ride starts empty and the loop sounds thinner. Some may be on Closed hat.) |
| Make, shelf | {row} · {sound} (tip: 909 · round and short) · Pitch as is · Length medium · Tone warm · Drive clean · Show 20 sounds |
| Make, Mentor line | Mentor: The original kick is a little higher and shorter: try Pitch up a step. · Suggest for kick · Bass under both: on |
| Make, rail | Mentor · Ask about the drums… |
| Make, save | closeness 71 / 100 · 909 round, from Hold On · Save kick |
| Make, Melody | Chords · Lead · Bar 33 · Am · Which one sounds like the track? · ▷ Track · Six AM’s guess · Am dark, calm · Am7 soft, open · Am9 dreamy, warm · Asus2 airy, unsettled · Drums under both: on · closeness · chords 58 / 100 · Stab chords, from Hold On · Save chords |
| All tracks, toolbar | Paste a SoundCloud link… · Filter tracks… · BPM · min · max · All genres ▾ |
| All tracks, headings | From SoundCloud 3 · Songs you own · {size} on this computer (tip: Kept in this browser, on this computer. Nothing is uploaded.) · Choose a file (tip: Or drop a file anywhere on this page.) |
| All tracks, columns | # · Track · Style · % · Also · % · BPM · Key · Energy · Tone · Time · Uploader tag / Size |
| Empty | Drop an MP3, WAV or AIFF here · Kept on this computer, never uploaded. |
| Drag-over | Drop to add a song you own · Kept on this computer, never uploaded. |
| Splitting row | Splitting · {n} min left · Cancel |
| Kept row | Remove (on hover) |
| Remove confirm | Remove this song’s parts? Frees {size}. Your file stays where it is. · Keep · Remove |
| After Remove | Removed {song} · Undo |

## Notes for the build

- Make's drum grid, shelf, Mentor rail and tabs are today's room. The changes there (no "Six AM
  heard these", no "Your turn…" line, Mute / Solo on hover, "Leave empty" in the control column,
  the shorter rail, the grey Vocals tab) are text and visibility only, with no change in function.
  They are listed above so the PM can keep or drop them as one batch.
- The word counts use the rendered page's `innerText` (`&count=1`), and only tokens with a letter
  or digit count. Mute / Solo hidden by opacity still count in `innerText`, so the visible count
  for Make is given separately.
