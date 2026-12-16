# Six AM Phase 8 eval report: hear every layer alone (16 Dec)

**PR:** https://github.com/OAJohansson/build-sprint/pull/114 · **Preview:** https://six-q1nxelwzp-mimirswell.vercel.app (drum model hosted, T291) · Graders: data-evals, user-tester, design-critic (none built what it graded). Detail: `2026-12-15-slice1-grade.md`, `-slice2-grade.md`, `-slice3-grade.md`, `2026-12-16-final-grade.md`, `../user-testing/report-2026-12-1*-p8-*.md`.

## Agent-checkable evals (final regression on 28c5951; fixes after it are T290)

| Eval | Bar | Result | Pass / fail |
| --- | --- | --- | --- |
| E1 Kick | F ≥ 0.90, leak ≤ −15 dB on ≥ 3 / 5 loops | 2 / 4 (Riesling passes; Tgheer F 0.71–0.74) | **fail** (model limit, same as the spike) |
| E2 Claps & snares | F ≥ 0.80, leak ≤ −10 dB | Tgheer passes (0.95–0.96); Riesling's quiet snares fail (0.26–0.48) | **fail** on Riesling (model limit); flagged "unsure" |
| E3 Hats & shakers | F ≥ 0.70, leak ≤ −6 dB on ≥ 3 / 5 | 3 / 5 (tgheer2 at −6.02, no margin) | pass |
| E4 Browser = reference | ≥ 40 dB | 43–61 dB | pass |
| E5 Split time, no dropouts | ≤ 20 s; 0 dropouts | 10.5–16.7 s warm, 11.6–12.3 s cold; 0 underruns on the shipped path (incl. a split while an owned song plays) | pass |
| E6 Parts sum back | ≤ −30 dB | −120 dB (loops), exact (owned) | pass |
| E7 Listening aids move energy | ≥ 6 dB on matching stems | Held 16/24, Centre 20/20, Mid 44/50 pass; **Struck 0/32, Wide 6/30, Low 6/15** | **fail** on Struck, Wide, Low; time-boxed (L322, L323), honest words in place |
| E8 Make's Original | ≥ 0.9 with the row's part / view | drum rows 18 / 18 with bass off (now the default, T290); Hear whole kit 9 / 9; Melody / FX aids 84 / 84 | pass |
| E9 Owned song | split once, kept, reopen ≤ 3 s | 6-min WAV kept in 2:53; reopen 44–151 ms on production, 0 model runs; Cancel / Remove free storage | pass |
| E10 Nothing uploaded | 0 audio bytes | 0 audio in 800+ requests; only JSON bodies (rebuild 1.9 kB, drum Save 0.5 kB) | pass |
| E11 No WebGPU | bands, says "rough" | "rough split", "Low band · mostly kick", model never fetched | pass |
| E12 Old work unchanged | suite green; old work identical | 674 / 674 tests; seeded maps, sounds and rebuilds parse identically against live main (8 / 8) | pass |
| E13 User test | ≥ 4 / 5 per job | kick alone 5, part in Make 4, add owned song 4, come back 5; whole evening 4 | pass |
| E14 Design | critic scorecard | **9 / 10** on the built app (clutter 2, hierarchy 2, legibility 1, feel 2, copy 2); round 6 prototype also 9 | pass (target) |
| E15 Honest labels | unsure parts say so; no false names | catches 8 / 10 bad parts, 0 false alarms; never "hi-hat" alone or "the pad" | pass |

Fixed after the regression and not re-graded: a stopped split now frees its partial parts (list = stored bytes); "Bass playing" off by default on all drum rows; the last design fixes (Melody knob fit, sticky tabs, Vocals dimmed).

## Guardrails
- C2: streamed audio and its parts stay in memory; 0 audio bytes sent anywhere.
- Owned songs: kept in this browser (OPFS); the song title, id and the rebuild's numbers reach the server (L326, for you to confirm).
- No paid API calls ($0). Owner data untouched: graders used `/dev/drums-apart`, `/dev/own` (own-sandbox) and test files made from the Cambridge-MT multitracks.
- No audio or model files committed.

## Skipped or not checked
- A real SoundCloud song end to end (headless can't run the Deck): the split while a streamed song's live Lab plays, and E5 on the streamed path.
- The hosted drum model in a real browser on the preview: hosted in your Vercel Blob store (T291), file hash and CORS checked, and the preview's build carries its URL; the first download (219 MB) and split on the preview are part of your check 1.
- Safari / Firefox, short windows below 1280 × 800, a store-bought MP3.

## For your final review (owner checks)
1. Drums apart by ear on a loved song: kick, claps, hats alone; does "Only this" on Claps sound thin (hidden rest, L316)?
2. Listening aids by ear: do Held / Centre / Low help, and are Struck / Wide worth keeping as worded?
3. Songs you own: add one of your own files, reopen it, loop a section, Rebuild.
4. L326: is it fine that an owned song's title reaches the server with its rebuild?
5. Phase 7 checks folded in (H11): Wobble on Click organ / FM glass / Detroit square, W5b, gold hints on a real map, Mine / Original by ear, first taps on the preview, a live Mentor answer.
6. One listen while a song splits, for any glitch.
7. Is it calm enough? (the reason for L309)
