# Phase 8 design round 2: Unfold, every screen the build needs

Define (decision 0028). The owner picked **Unfold** (L308). This round develops it into Listen,
Make and Songs you own, at 1440 × 900 and 1280 × 800. It is not scored here: the PM sends these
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
| 1.3 | Unsure part: Claps & snares "Not sure: quiet, hats leak in" (full reason on hover), dashed block | `l-unsure` | `1-listen-3-unsure` ★ |
| 1.4 | Melody & FX as Centre / Wide (Wide heard alone) | `l-cw` | `1-listen-4-centre-wide` |
| 1.5 | Melody & FX as Low / Mid / High (Low: "under 250 Hz, without the bass") | `l-lmh` | `1-listen-5-low-mid-high` |
| 1.6 | No WebGPU: Low / Mid / High band, "mostly the kick · rough"; Drums says "Rough: split by pitch, not by drum" (H8) | `l-rough` | `1-listen-6-no-webgpu` |
| 1.7 | Listen while a song you own splits: the job sits in the app bar, with Cancel | `l-job` | `1-listen-7-while-own-song-splits` ★ |
| 2.1 | Make, Kick row: **A · Original: just the kick** (H4) | `m-kick` | `2-make-1-kick` |
| 2.2 | Make, Closed hat row: A · Original: hats & shakers; the context line says the hats, shakers and rides play together, never the closed hat alone (H5) | `m-hats` | `2-make-2-closed-hat-row` ★ |
| 2.3 | Make, drums not split yet: A · Original drums; "Drums not split yet: A plays all the drums for about 6 s" | `m-wait` | `2-make-3-not-split-yet` |
| 2.4 | Make, Melody: A · Original + "Held sounds ▾" (the chosen view) | `m-mel` | `2-make-4-melody-held` |
| 2.5 | Make, Melody: the "A plays" menu open (whole part, then the three aids) | `m-menu` | `2-make-5-melody-menu` |
| 3.1 | All tracks, Songs you own empty: drop zone + "choose a file" | `o-empty` | `3-own-1-empty` |
| 3.2 | Drag-over: the whole page is the drop target | `o-drag` | `3-own-2-drag-over` |
| 3.3 | Whole-song split in progress: row with %, time left, Cancel (tempo and key already found) | `o-split` | `3-own-3-splitting` ★ |
| 3.4 | Kept list: size per song, total, Remove | `o-kept` | `3-own-4-kept` |
| 3.5 | Remove, confirmed in place: "Frees 388 MB; your original file stays where it is" · Keep / Remove | `o-remove` | `3-own-5-remove-confirm` ★ |
| 3.6 | An owned song open in Listen: no Deck, "Your file", sub-lanes across the whole song, any section loopable ("Click a section to loop it", Loop on hover) | `l-owned` | `3-own-6-open-in-listen` ★ |

## What changed from round 1, removed first

**Removed**

1. The Songs you own strip at the bottom of Listen (the round-1 weak spot: dense, and it showed
   file names while you're listening to a different song). Songs you own move to All tracks.
2. "Loop bars 33–48" above the labels: the loop chip already says it.
3. S / M letter buttons: today's Listen uses the headphones (hear only) and speaker (mute) icons,
   so the sub-lanes use those too.
4. The empty space under the lanes: rows now share the height (families 1.35 : sub-lanes 1).
5. The "Listening aids…" line that crossed the loop; it now sits after the loop.
6. Make: "A · Original melody" + a second "A plays Held" label (one said it twice). Now
   "A · Original" and the menu.
7. Make, closed-hat row: the note in the bottom bar (it was cut at 1280); the context line above
   the rows says it instead.
8. All tracks: the "parts kept" column (every kept song has them) and the job line in the app bar
   while you're on All tracks (the row already shows it).

**Added (each with the reason)**

1. A one-line description under every part ("hi-hats, shakers, rides"): the user needs to know
   what a part holds before soloing it, and H5 needs "Hats & shakers" to say it isn't the hi-hat
   alone.
2. Today's dimming rule applied to sub-lanes (parts not heard dim): the user needs to see what is
   playing while hearing one part alone.
3. "Songs you own" as a second list on All tracks, below "From SoundCloud": that's where songs
   come in today (the paste field), and the user needs one place to see sizes and remove.
4. A drag-over state for the whole page and a "choose a file" button: dropping needs a target,
   and the button is the keyboard way in.
5. The job line in the app bar (only away from All tracks): the user keeps working during a
   2–9 minute split and needs to see it and cancel it from anywhere (H6).
6. In-place remove confirmation with the size freed: removal can't be undone (web guidelines).
7. "A plays" menu on Make's Melody tab: H4 needs a way to choose which view the Original plays.
8. A "Loop" hint on a hovered section and "Click a section to loop it" (owned songs only): the
   user needs to know that any section can be looped (L307).

## Skills run before the critic pass

- **emil-design-eng:** press feedback on buttons (scale .97, transform only, 120 ms ease-out,
  off under reduced motion); the menu opens from its trigger (bottom-left origin, 160 ms, from
  scale .97, no motion under reduced motion). Nothing moves while typing or playing.
- **web-design-guidelines:** labels on every icon button (aria-label "Hear only Kick", "Mute
  Kick"); split progress in `role="status"` / `aria-live`; the menu is `role="menu"` with
  `menuitemradio` and closes on Escape; destructive Remove is confirmed; curly apostrophes;
  tabular numbers in tables and times; hover states on every button; the drop has a button
  alternative.
- **break-ui** (`&data=worst`: 90-character title, 80-character file name, 1.2 GB / 58 min
  song, a file called "a.mp3" with no tempo, a 7 % job with 9 min left): the title had shrunk to
  "Tim Deluxe [Fe…" at 1280 (fixed: the title keeps 220 px and the playback time hides under
  1320 px; the playhead shows it); the unsure line wrapped and was cut (now one line, the full
  reason on hover); the closed-hat note in Make's bar was cut (moved up); "about 9 min left" was
  cut in the job row (now "9 min left"); a missing tempo showed a gold dash (now dim). File names
  truncate in the middle so the extension stays; held up: the job line, the kept list, the Make
  bar with long names.

## Decided from the pack (for the PM to log)

1. Songs you own live on All tracks, not in a strip in Listen. Rests on L307 ("like a streamed
   song minus the Deck": a streamed song comes in on All tracks) and decision 0007; the owner can
   veto this on the canvas.
2. Hats-family rows in Make (Closed hat, Open hat, Shaker / percussion, Ride) all play
   "Hats & shakers" as their Original. Rests on L304 / H5 (no method gives the hi-hat alone).
3. No WebGPU: the bands are named "Low / Mid / High band" with "mostly the kick" etc. and
   "rough". Rests on H8 and L305.
4. Make's Melody view is chosen in Make ("A plays"), starting from whole melody & FX. Rests on
   H4 ("the chosen view") and L306.

## Tells checked (tells.md)

No gradients, glows or glass; no cards in cards (the list is a table on the background); no
eyebrows except the menu's group names (needed to tell the three aids apart); one accent (gold)
plus the family colours already in the app; sentence case throughout; no emoji; motion only on the
menu and button presses. Pills: the views switch and the hear chip are today's controls.

## Copy table (draft copy, for the owner to rewrite)

| Where | Text |
| --- | --- |
| Listen, Drums row | split into 3 parts, in the loop · split into 3 parts, the whole song (owned) · splitting: about 6 s left · Rough: split by pitch, not by drum |
| Listen, Kick | Kick · the low thump on the beat |
| Listen, Claps & snares | Claps & snares · the hits on 2 and 4 |
| Listen, Hats & shakers | Hats & shakers · hi-hats, shakers, rides |
| Listen, sub-lane while splitting | waiting for the split… |
| Listen, lane note | Split in the loop only. Loop elsewhere to split there. · Splitting the drums. The loop keeps playing. · The real split needs WebGPU: these are pitch bands |
| Listen, unsure | Not sure: quiet, hats leak in (hover: Not sure: the claps are quiet in this loop and the hats leak in) |
| Listen, no WebGPU rows | Low band · mostly the kick · rough / Mid band · mostly claps and snares · rough / High band · mostly hats and shakers · rough |
| Listen, Bass / Melody & FX / Vocals | the low line · chords, leads, pads, effects · singing and chops |
| Listen, views row | Hear it as · Held / Struck · Centre / Wide · Low / Mid / High · Listening aids: sorted by sound, not instrument |
| Listen, view rows | Held · long sounds: pads, chords, risers / Struck · short sounds: stabs, plucks, hits / Centre · what sits in the middle / Wide · what spreads left and right / Low · under 250 Hz, without the bass / Mid · 250 Hz to 2.5 kHz / High · over 2.5 kHz |
| Listen, icon labels | Hear only {part} · Mute {part} |
| Listen, hear chip | Only {part} × · {parts} muted × |
| Listen, owned head | Your file · 6:58 · 124 BPM · key F minor · Click a section to loop it · Loop |
| App bar job | Splitting {file} {n}% {n} min left · Cancel |
| Make, context line | A plays just the kick, Drop 1, bars 33–48, looping · A plays the hats, shakers and rides together: no split hears the closed hat alone · Drums not split yet: A plays all the drums for about 6 s · A plays held sounds, Drop 1, bars 33–40, looping |
| Make, A button | A · Original: just the kick · A · Original: just the claps & snares · A · Original: hats & shakers · A · Original drums · A · Original |
| Make, A plays menu | Whole melody & FX · chords, leads, pads, effects / Held sounds · pads, chords, risers / Struck sounds · stabs, plucks, hits / Centre · what sits in the middle / Wide · what spreads out / Low · under 250 Hz / Mid · 250 Hz–2.5 kHz / High · over 2.5 kHz / Listening aids: sorted by sound, not instrument |
| All tracks, headings | From SoundCloud · Songs you own · none yet · {n} · {size} on this computer, never uploaded |
| All tracks, add | Drop a file anywhere to add one, or choose a file |
| Empty state | Drop an MP3, WAV or AIFF here, or choose a file · Six AM finds the tempo, key and sections, splits the whole song once, and keeps the parts on this computer. Nothing is uploaded. |
| Drag-over | Drop to add a song you own · It’s split once and kept on this computer. Nothing is uploaded. |
| Splitting row | Splitting {n}% {n} min left · Cancel |
| Kept row | {size} · Remove |
| Remove confirm | Remove {song} and its split parts? Frees {size}; your original file stays where it is. · Keep · Remove |

The rest of Make (rows, shelf, knobs, Mentor, Save) is today's copy, unchanged.

## Not shown

Mobile (the Lab is desktop-only today); a failed split or a file that can't be read (error
copy for the build round); storage full in this browser.
