# User test: Six AM Phase 8 slice 3 ("Songs you own"), 2026-12-15

**Persona:** the owner, with a bought track to remake · **Method:** simulated (agent), desktop Chrome 1440 × 900 and 1280 × 800, cold first then hover · **Build:** 01f060a (slice 3 at 982e51a), sandbox `/dev/own` on :3037, test files from `~/sixam-spike/own-test` · Shots: `shots-2026-12-15-p8-slice3/` (e6b929e). Saved by the PM from the tester's hand-back.

## Verdict
"I dropped my WAV on the page and it took care of the rest. It told me how long it would take, I could cancel, and a reload or a restart didn't lose anything. Opening the song puts me straight in the drums with every part ready. What surprised me: my 63 MB file now takes 505 MB. And the tiny clip just said 'Couldn't split' without saying why."

## Scores
| Scenario | Score | Bar | Result |
| --- | --- | --- | --- |
| P8-S7 Add a song I own (E13) | **4** | ≥ 4 | pass |
| P8-S8 Come back to it, loop any section (E13) | **4** | ≥ 4 | pass |
| P8-S9 Remove, undo, remove | 4 | report only | pass |
| P8-S5 re-check: listening aids | 4 (was 3) | report only | pass |

- S7: 0 taps (drop) or 1 + the dialog; 6-min WAV kept in 200 s, MP3 (2:34) 126 s, AIFF (1:32) 81 s; Cancel removes everything; the split keeps going while another Lab is open; `notes.txt` gets "Six AM takes MP3, WAV and AIFF files."; no request other than GET, no request bodies; OPFS bytes = list bytes.
- S8: list survives reload and Chrome restart; 4 taps to kick alone in the second drop, 5.9 s after opening; 0 model runs; parts read in 183 ms; no Deck anywhere; Make shows "A · Original kick / B · My kick / Whole kit"; Rebuild's Original plays the file.
- S9: Remove on hover / Tab; confirm in place "Frees 130 MB. Your file stays where it is."; Undo for 6 s; gone after a reload.
- S5: "By sustain / By width / By pitch range" with second lines understood without hover; no Hz on screen.
- Busy: empty section 14 words; split progress shows three times (row bar, gold underline, app bar).

## Findings
| ID | Severity | What happened | Suggestion |
| --- | --- | --- | --- |
| U10-1 | minor | a 63 MB WAV takes 505 MB kept (MP3 3 → 193 MB, AIFF 16 → 130 MB), unexplained | say it on the size tip ("the song plus its 7 parts") or compress |
| U10-2 | minor | a 2-s clip: "Couldn't split · Split again", no reason | "Too short to split"; no Split again |
| U10-3 | polish | BPM and key blank until kept though analysis ends at ~35 s; first estimate "under a minute" then "2 min" | fill them once analysed; hold the estimate until the first stage ends |
| U10-4 | polish | "Part A" cut to "Par" at 1440; the test file's map has a 112-bar Intro and no breakdown | full name on hover; map on test files to data-evals |
| U10-5 | minor | Rebuild shows no "has claps" and no "has kick" in the Intro while Listen's lanes are active there | derive the hints from the split drum parts |
| U10-6 | minor | reloading within the 6 s Undo silently keeps a removed song | finish removal on page hide |
| U10-7 | polish | invisible Remove buttons still take clicks | `visibility: hidden` until hover / focus |
| U10-8 | polish | aid second lines lose descenders at 1280; empty third row under two-lane aids | 2 px more height; quieter empty row |

## Value
Earns its place: owned songs open in about 2 s with every part ready, no Deck, across restarts; "never uploaded" holds. Not yet: the 8× size with no explanation. Would bring them back: "carry on in Make" from the row.

## Progress
Most valuable view to add: a "17 to fill → 9 to fill" cell on each owned song's row, from its rebuild.

## Method notes
Can't hear (hooks `probe`, `hear`, `__sixamOwnOpen`); the drop was a synthetic DragEvent with the real file; sandbox store and test files only; Rebuild code "test-code". Not done: two splits at once, clearing site data, the Rebuild PUT's body size.
