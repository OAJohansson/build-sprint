# User test re-check: Six AM Phase 8 slice 1 ("Drums apart"), 2026-12-15

**Persona:** the owner, remaking a drop's drums by ear · **Method:** simulated (agent), desktop Chrome 1440 × 900 and 1280 × 800, cold first then hover · **Build:** af4ca44 (fixes 51e30b4), sandbox `/dev/drums-apart`, 5 loops · Shots: `shots-2026-12-15-p8-slice1-retest/` (4497e43). Saved by the PM from the tester's hand-back.

## Verdict
"Now it does what I asked. Kick, then clap, then hats: one tap each, and each one really is alone. In Make, A is the original kick and B is my kick, nothing else, and the closeness number finally means something. I'd use this every time I remake drums."

## Scores
| Scenario | Before | Now | Bar | Result |
| --- | --- | --- | --- | --- |
| P8-S1 Hear the kick alone (E13) | 4 | **5** | ≥ 4 | pass |
| P8-S2 What's in each part / how sure | 4 | 4 | report only | pass |
| P8-S3 Rough fallback | 4 | **5** | report only | pass |
| P8-S4 Hear a drum in Make (E13) | 3 | **4** | ≥ 4 | pass |

- S1: 6 taps for the whole task (was 8); kick alone 10.1–10.6 s after the loop starts on all 5 loops; each part ≥ 0.999 with itself, ≤ 0.21 with the others; ⇧-click adds.
- S4: 2 taps per row switch + 1 for B; A plays the row's part on all 5 loops (0.88–1.0); B plays only the open row of Mine; empty Ride greys B with "Nothing to compare with here: pick a ride by ear, then tap its hits in."
- Understood cold: S1 yes (icons read as mute / hear this; the header chip confirms); S3 yes ("Low band · mostly kick", plain "rough split" tip); S4 yes for A; fill-by-ear reason behind a dotted underline; "Leave empty" works with Undo.
- Busy check: Make with Kick open, shelf excluded: **109 visible words** at 1440 and 1280 (round 6: 119; before fixes 132–149); 190–199 with the shelf.

## U8 status
U8-1, 2, 3, 4, 5 (icon ≈ 3.8:1, Tab reaches Mute), 6 (tight), 7, 8, 10, 11 fixed. U8-9 not verified (highlight in code, `justSplit`, not caught in a shot).

## New findings
| ID | Severity | What happened | Suggestion |
| --- | --- | --- | --- |
| U8-12 | polish | On the Kick row, "Whole kit" sits below the long sound shelf, out of sight at both sizes | put it next to A / B in the bottom bar |
| U8-13 | polish | B shows only "B · Mine" (", kick only" is screen-reader text) while A says "Original kick" | show "B · My kick" |

For data-evals: on tgheer1, Make's Claps & snares row has a hit on every beat (the kick's steps) plus extras, same before the fix; Listen's claps part doesn't correlate with the kick (0.013). May be the loop.

## Still holds
No POSTs, no audio sent; no model fetch with `split=rough`, cached after; "unsure" on riesling1, riesling2, chardonnay1; "Hats & shakers" everywhere, never "hi-hat".
