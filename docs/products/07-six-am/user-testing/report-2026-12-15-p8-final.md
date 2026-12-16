# User test: Six AM Phase 8, final pass ("the whole evening"), 2026-12-15

**Persona:** the owner, an evening remaking a song they bought · **Method:** simulated (agent), desktop Chrome 1440 × 900 and 1280 × 800 · **Build:** c29dda8 (fixes 3e43f24), sandbox `/dev/drums-apart` and `/dev/own`, test files only · Shots: `shots-2026-12-15-p8-final/` (critic set plus 4 evidence shots). Saved by the PM from the tester's hand-back.

## Verdict
"It's one evening now, not a fight. I hear the kick on its own, then I hear the original kick next to mine. I try a listening aid and can tell what 'often the lead' means. I drop in a song I bought, and when I come back it opens in seconds with everything split. The size line even tells me why it's big. I'd use this every week."

## Score
| Job (E13) | 1440 | 1280 | Bar |
| --- | --- | --- | --- |
| Hear the kick alone | 5 | 5 | ≥ 4 |
| Hear a part in Make | 4 | 4 | ≥ 4 |
| Add an owned song | 4 | 4 | ≥ 4 |
| Come back to it | 5 | 5 | ≥ 4 |
| **P8-S10 the whole evening** | **4** | **4** | report |

## The evening
| Step | Taps | Time | Screen |
| --- | --- | --- | --- |
| Kick alone (tgheer1) | 2 | 13.2 s after Play (split ~10 s) | "splitting, 8 s left", then "Only Kick ×" |
| Make kick A then B | 2 | at once | "A · Original kick" (1.0) / "B · My kick" / "Whole kit: off"; closeness 68 |
| By width, Centre alone | 2 | at once | "often the lead" / "what differs left and right" |
| Add MP3, AIFF, 6-min WAV | 1 + dialog each | 126 s, 58 s, 180 s | tempo and key while splitting |
| Reopen, loop Drop 2, kick alone | 4 | 4.4 s; parts in 186 ms; 0 model runs | "Your file · 5:57 · 118 BPM · E minor", no Deck |
| Rebuild | 1 + code once | ~3 s | has kick / claps / hats / bass per section, matching Listen |

## Slice-3 findings
U10-1, 2, 3, 5, 6, 7 fixed. U10-4 not fixed ("Par" still cut; full name only in aria-label). U10-8 half (descenders fine; empty third aid row stays). Split progress: underline gone, but row bar and app-bar bar both show on Songs you own.

## Busy check
Listen 66 words (round 6: 71); Make Kick row 113 (119); Songs you own with three songs ~45 table words.

## New findings
| ID | Severity | What happened | Suggestion |
| --- | --- | --- | --- |
| U11-1 | polish | Make menu wraps "what differs left and right" | "left vs right" |
| U11-2 | polish | on an owned song, aid lanes outside the loop are rows of small dotted boxes over 176 bars | one faint outline, as the drums use |

## Value and progress
Earns its place: "hear one part alone → match it in Make → keep my own songs"; weekly use. Add: a "9 / 17 filled" cell per owned song.

## Method notes
Can't hear (hooks); sandbox store, test files, "test-code"; the one PUT (rebuild) 1,934 bytes, numbers and the name; no audio in any request. Not re-run: short windows below 1280 × 800, the Phase 5–7 old-work check.
