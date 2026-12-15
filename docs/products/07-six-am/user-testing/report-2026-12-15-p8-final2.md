# User test: Six AM Phase 8, after the design-fidelity round, 2026-12-15

**Persona:** the owner, by ear, no theory · **Method:** simulated (agent), 1440 × 900 and 1280 × 800 · **Build:** 57c6584 (round 393119a), sandbox · Shots: `shots-2026-12-15-p8-final2/` (3d28f45). Saved by the PM from the tester's hand-back.

## Verdict
"It's calmer. A/B sits next to Play now, the 20 sounds stay folded until I want them, and I can still find everything that moved. The one time I pressed Save and nothing happened, I didn't know whether my kick was kept. Fix that and I'd use this every week."

## Scores
Hear the kick alone 5 · Rebuild one part in Make (S4) 4 · Make Melody A menu (S6) 4 · Add a song I own 4 · Come back to it 5.

## Old features still reachable (H10)
All pass: sound credits (⚙ menu), copy bar (pager icon), 20 sounds ("Show 20 sounds", swap works), Mute / Only this by keyboard on all 6 rows, Vocals "Not yet" tooltip, Whole kit, Drums under both, Rebuild link, "Ask the Mentor" on every tab. Phase 7 spot checks pass (Suggest, Leave empty + Undo, click-to-jump, Save on an owned song) except Save on the dev test loop (U12-1).

## Busy check
Listen 64 words (66) · Make Kick ~108 visible (113) · Make Melody 131 (157) · Songs you own 54.

## Findings
| ID | Severity | What happened | Suggestion |
| --- | --- | --- | --- |
| U12-1 | major | Save on a loop with no key does nothing (no request, no message) | save without key or disable with a reason |
| U12-2 | minor | copy-bar tooltip runs off the right edge | open left / below |
| U12-3 | minor | Mute / Only this 65 Tabs after the row name | earlier in tab order |
| U12-4 | minor | Make head at 1280 cuts the song title | title first, chip shortens |
| U12-5 | minor | Melody knobs half hidden at 1280 | fix layout |
| U12-6 | polish | owned song loop: main lanes not dimmed outside the loop | dim them |
| U12-7 | polish | "%" / "Also" heads are jargon; "Progressive Hou…" cut | plain words; wrap |
| U10-8 | polish (open) | empty third aid row | remove |

Fixed since the last pass: U10-4 ("Pt A"), U11-1, U11-2, split progress shown once.

## Progress
Most valuable addition: one line per owned song ("kick ✓, bass 60/100, melody –").
