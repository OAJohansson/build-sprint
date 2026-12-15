# User test: Six AM Phase 8 slice 2 ("Melody & FX listening aids"), 2026-12-15

**Persona:** the owner, remaking the top of a drop by ear · **Method:** simulated (agent), desktop Chrome 1440 × 900 and 1280 × 800, cold first then hover · **Build:** b3d058a (slice 2 at 67c3ea8), sandbox `/dev/drums-apart` on :3037, tgheer1 and riesling1 · Shots: `shots-2026-12-15-p8-slice2/` (5da78ec). Saved by the PM from the tester's hand-back.

## Verdict
"The switch under Melody & FX is easy: three choices, one tap, and the lanes change. 'Low / Mid / High' makes sense straight away. 'Held / Struck' and 'Centre / Wide' only made sense once I hovered or opened the Make menu, where it says 'pads, chords, risers'. In Make, the little ▾ next to A gives me exactly the part I want in two taps, and it stays chosen. I'd still like a part called 'Lead'."

## Scores
| Scenario | Score | Bar | Result |
| --- | --- | --- | --- |
| P8-S5 Hear chords, lead and pads apart (Listen) | 3 | report only | struggle (names need hover) |
| P8-S6 Choose what A plays (Make; E13) | **4** | ≥ 4 | pass |

- S5: 1 tap per view, 1 per lane alone, 11 taps in all; aids ready 10.3–10.9 s after the loop starts (~35 s on a first-ever visit). Each lane plays alone (−120 dB on the others) for all 7 parts on both loops.
- S6: 2 taps per change (▾, item); Esc closes and returns focus; A's label follows the pick; the choice is kept across rows and shared by Melody and FX; before the aids are ready the menu says "being made, a few seconds" with Whole playable. Bass: "A · Original bass", no menu.
- Understood cold: Low / Mid / High yes; Held / Struck half; Centre / Wide no until the tip. The Make menu's second lines ("pads, chords, risers") answer it cold; Listen lacks them. The ▾ is found only by someone looking for it.
- Busy: Listen at rest 58–59 words (slice 1: 55); aid names appear twice (switch and lanes). Make Melody 157 words (mostly chords and the question cards). Lane heights change between two- and three-lane aids, so Drums and Bass shift a little.

## Slice 1 leftovers
U8-9 fixed (`data-highlights` = 1, ~1.2 s highlight); U8-12 fixed (Whole kit beside A / B); U8-13 fixed ("B · My kick").

## Findings
| ID | Severity | What happened | Suggestion |
| --- | --- | --- | --- |
| U9-1 | minor | Listen aid lanes say only "Held / Struck / Centre / Wide"; the Make menu has second lines | same second line on the lane ("Held · pads, chords") |
| U9-2 | minor | "under 250 Hz", "250 Hz–2.5 kHz", "over 2.5 kHz": Hz is jargon | "deep body", "where chords sit", "air and shimmer"; Hz in the tip only |
| U9-3 | minor | the ▾ into A's menu is 21 × 33 px, faint, glued to A | widen it, or open the menu from A's label |
| U9-4 | polish | no "Lead"; Centre's tip only says "often the lead" | "Centre · often the lead" |
| U9-5 | polish | "Original centre" vs "Original wide sounds" | "… sounds" everywhere |
| U9-6 | polish | aid names repeat in the switch and the lanes | keep one |
| U9-7 | polish | one view shared by Melody and FX | report only |

## Value
Earns its place: the Make menu (2 taps to hear just the held sounds or the stabs beside my chords); Listen's Low / Mid / High. Not yet: Centre / Wide in Listen. Would bring them back: a lane saying "probably the lead".

## Progress
Most valuable view to add: a "chords ✓ · lead – · pads –" line in Make's tab bar that fills as rows are saved.

## Method notes
The agent can't hear; "what plays" from `aids()`, `probe`, `hear`, `labelsVisible`. Whether Held / Struck separate pads from stabs is E7 and the owner's ear. Make's probe includes the drums bed, so A was judged by `viewPlays`. Bass tab not rerun at 1280.
