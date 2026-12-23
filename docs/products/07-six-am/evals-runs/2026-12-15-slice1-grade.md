# 07 Six AM Phase 8 slice 1 ("Drums apart"): data-evals grade (2026-12-15)

Grader: `data-evals`, who did not build the slice. Graded code: branch `claude/keen-volhard-065c47` at
`650c6c7` (slice commit `5493522`). The bars come from `evals.md` (Phase 8, E1–E15). They were
not moved. In scope: E1–E6, E8, E10, E11, E12 and E15 (agent part). Out of scope: E7, E9, E13 and E14.

**Setup.** `pnpm -F 07-six-am dev` (port 3007) served the sandbox page `/dev/drums-apart` on the
local Cambridge-MT loops in `~/sixam-spike`. That page uses no SoundCloud, no Deck and no access
code, and nothing is saved. Browser: the installed Google Chrome, headless (`--headless=new`,
`--enable-unsafe-webgpu`, `--mute-audio`). It was driven by `evals/drum-split/slice1_browser.mjs` and
`slice1_make.mjs` over Playwright. **WebGPU was real on every model run: adapter `apple/metal-3`**
on this Mac (the owner's). For grading only, the app's own parts were read from the page's memory
through React's fiber tree (`LabTransport.loopDrumPart`). They were written as WAVs to
`~/sixam-spike/out/<loop>/app/<tag>/`, never into the repo. Scores: `evals/drum-split/grade_slice1.py`.
It uses the same truth, metrics and detector as `grade_drumsplit.py` (onset F ±30 ms, Faud, lag-aware
leak, SI-SDR). No paid API was called. No owner data was touched. Each split ran twice for E1–E5
(app pipeline, then `&drums=spike`), plus the E8, E11 and E15 runs.

**Pipeline as shipped (what E1–E3 grade):** mix → the app's in-browser htdemucs drums → MDX23C fp16
on WebGPU → Kick = `kick`, Claps & snares = `snare`, **Hats & shakers = `toms + hh + ride + crash`**
(`MODEL_GROUPS` in `drum-split.ts`), plus a hidden rest. The app's htdemucs drums match the spike's
to 17–24 dB SI-SDR, and both match the true drums equally (6.2–10.0 dB against 6.3–10.2 dB) at lag 0.

## Results

| # | Check | Bar | Result | Pass/fail |
|---|---|---|---|---|
| E1 | Kick part, F and leak per loop | F ≥ 0.90 and leak ≤ −15 dB on ≥ 3 of 5 loops; no worse than the spike | **2 / 4** scorable loops: riesling1 0.977 / −24.9, riesling2 0.904 / −23.8 pass. tgheer1 0.737 / −21.4 and tgheer2 0.708 / −20.8 fail on F (Faud 0.906 / 0.875); ElecDrum1's once-a-bar hit counts as leak, as in the spike grade. chardonnay1 has only kick+snare truth (0.896 / −20.8, reported). Against the spike's MDX23C: F within 0.02, leak within 0.3 dB on every loop, so it is no worse | **fail** (spike was also 2/4) |
| E2 | Claps & snares part | F ≥ 0.80 and leak ≤ −10 dB wherever the clap is within 12 dB of the kick | Tgheer passes (0.949 / −16.7, 0.958 / −16.9). Riesling's snares are 10.4 dB under the kick, so the bar applies to them too: 0.479 / −4.7 and 0.262 / +0.2 fail. Their snares are quiet under the percussion bed (−34 dB under −25 to −28 dB). That is the same failure as the spike (0.46 / −4.4, 0.27 / +0.3) | **fail**, 2 / 4 (as the spike) |
| E3 | Hats & shakers part (target: hi-hat + shaker) | F ≥ 0.70 and leak ≤ −6 dB on ≥ 3 of 5 loops | **1 / 5**: only chardonnay1 passes (0.788 / −8.0). tgheer1 0.815 / **+5.4**, tgheer2 0.739 / +5.6, riesling1 0.956 / +3.0, riesling2 0.814 / +9.9. **Worse than the spike's 2 / 5**: the spike graded `hh` alone, and the app adds `toms`. Spike outputs re-scored the app's way: tgheer1 hh alone 0.78 / −6.4 (pass), hh+ride+crash 0.78 / −6.5 (pass), hh+**toms**+ride+crash 0.80 / +5.8 (fail) | **fail** (1/5 against the spike's 2/5) |
| E4 | Browser = reference | ≥ 40 dB SI-SDR against the ONNX-CPU fp32 reference on kick, snare, hats | 5 loops, same htdemucs input (`&drums=spike`, input identical to 241 dB): kick 58.7–60.7, claps 43.3–55.3, hats 46.8–51.3 dB. The minimum is chardonnay1's claps at 43.3. The app's hook was checked independently in Python from the exported parts (same numbers to 0.1 dB). References for tgheer2, riesling2 and chardonnay1 were made here with `drumsep_reference.py fp32` (each matches audio-separator to ≥ 91 dB) | **pass** |
| E5 | Split speed, no stutter | ready ≤ 20 s after the loop is in memory; 0 dropouts while it runs | `readyMs` 13.3–14.2 s over 13 warm runs (5 loops × 2, plus constructed loops at 10.0–13.6 s); cold model 10.6–14.2 s (3 runs). Audio underruns (`AudioContext.playbackStats`) during the split and 3 s past the hand-over: **0 in 17 of 17 model runs**. Main-thread long tasks: 0; rAF gaps > 50 ms: 0; audio clock against wall clock within ±17 ms over 16 s. The ETA in the status was right to within ~1.5 s | **pass** (see caveats) |
| E6 | Parts sum back | kick + claps + hats + rest = drums within −30 dB | Hook: −120 dB on all 5. Independently from the exported WAVs: −177 to −181 dB (max error 7e-9). This holds by construction, since rest = drums − three. Without the rest the three parts miss −24.6 to −28.5 dB. In playback, "Only this" on Drums after the hand-over correlates **1.000** with the drums part on 3 / 3 loops, so the swap is sample-aligned | **pass** |
| E8 | Make's Original plays the row's own part | 5 / 5 rows per family, correlation with the part ≥ 0.9; before the split, says so and plays the whole part | Drums, all 6 rows × 3 loops (tgheer1, riesling1, chardonnay1), Bass under A off: **18 / 18 at 1.000** with the matching part (Kick → kick, Clap → claps, Closed / Open hat, Shaker, Ride → hats). Before ready: `original = "drums"`, label "A · Original drums for now", correlation with drums 1.000 (3 / 3). Bass family, drums under A off: 0.999 with bass. **With the default "Bass playing: on"** the hats rows fall to 0.17–0.42 on riesling1 and chardonnay1 (0.94–0.97 on tgheer1) | **pass** on the part; default bed flagged below |
| E10 | Nothing uploaded | 0 bytes of audio in any request; streamed loops never in storage | 983 requests over 19 runs: **0 non-GET, 0 request-body bytes**. Hosts: localhost (app, the sandbox's local loop files, the drum model) and huggingface.co / its CDN (htdemucs, as before). After the runs, storage held Cache Storage `sixam-models` = the two model files only (219 MB + 181 MB), with OPFS, IndexedDB and localStorage all empty | **pass** |
| E11 | No-WebGPU fallback | with WebGPU off, bands play and say "rough" | Two ways: `&split=rough`, and real Chrome with `--disable-webgpu --disable-gpu` (adapter: none). Both gave `method: "bands"`, lanes "Drums **rough split**", "Low band / Mid band / High band", reason "no WebGPU adapter". **The drum model was never requested.** Make A: "A · Original low / mid / high band **rough**", each correlating 0.997–1.000 with its band. Bands sum exactly (−120 dB) | **pass** |
| E12 | Old work unchanged | full suite green; old sounds, tracks, rebuilds identical | `pnpm -F 07-six-am test`: **64 files, 657 tests passed**. `tsc --noEmit` clean, `eslint` clean. The diff `a4e8864..HEAD` touches only `src/lib/lab/{drum-split*, drumsplit*, live.ts, transport.ts}`, the Lab components, the dev pages and `.env.example`. Nothing under `src/lib/make`, `synths`, `tracks`, `map` or `studio-lanes` changed, so sounds, tracks and rebuilds are untouched by construction. The only test file added is `drum-split.test.ts`. Behaviour seen: the in-lane kick / hats estimate rows are gone (T267) and the copy reads "Bass playing" (was "Bass under both") | **pass** (old evals were not re-run, see below) |
| E15 | Honest labels (agent part): an unsure part says so | an unsure part says so; "Hats & shakers" ≠ hi-hat | **Labels:** never "hi-hat" alone. The tip says "Hi-hats, shakers and rides: all the high sounds together". **The rule fires on absent parts:** 4 / 5 constructed absent parts were flagged quiet (tgheer1 without claps → claps −22.1 dB; without kick → kick −20.0 dB, right on the threshold; riesling1 kick-only → claps −22.8, hats −28.6). Not flagged: riesling1 without hats → "Hats & shakers" −12.5 dB, which is all bright percussion. **It misses every leaky real part: 0 / 6** (tgheer1/2 hats +5.4 / +5.6 dB, riesling1/2 claps −4.7 / +0.2, riesling1/2 hats +3.0 / +9.9). The leak branch (envelope cosine ≥ 0.85) never fired; the highest value on 9 loops was 0.55. **False alarms: 0 / 15** parts on the real loops. **Honesty of content:** on Tgheer, "Hats & shakers" is 49 % claps and 27 % low toms by energy, with hats + shakers at 22 % | **fail** on "an unsure part says so" (recall 4 / 11, precision 4 / 4) |

Pass: E4, E5, E6, E8, E10, E11, E12. Fail: E1 and E2, both equal to the spike, a known limit of the
model. E3 and E15 fail because of slice-1 choices.

## Biggest problems, ranked

1. **Toms are grouped into "Hats & shakers" (E3, E15).** On Tgheer, MDX23C's `toms` output is
   mostly the clap/snare (−4 dB of it) and the tom-like ElecDrum1/3. Adding it moves Tgheer's hats
   from leak −6.4 dB (pass) to +5.4 dB (fail), and makes the part half claps. The spike
   graded `hh` alone and L304 never put toms in the top part. *Fix:* group only `hh + ride + crash`
   into Hats & shakers and move `toms` into the rest. Re-scored on the spike's outputs, that gives
   tgheer1 0.78 / −6.5 (pass), chardonnay1 0.84 / −8.5 (pass), so 2 / 5, the spike's level (still
   under the 3 / 5 bar). The rest then also plays only with all three parts on, so nothing is lost.
2. **The unsure rule can't see leak (E15).** Leaked hits share the target's beats (claps on kick
   beats) or come from groups that have no part (percussion → hats), so the envelope cosine stays at
   0.03–0.55 and the leak branch never fires. Riesling's claps (F 0.26–0.48) and three hats parts
   that are mostly other things show as sure. *Fix (for the engineer to try; numbers here are
   diagnostics only):* add a spectral check per part. For example, the hats part's energy below 2 kHz is 73 % on
   Tgheer and 53 % on riesling2 (both fail), against 8 % on chardonnay1 (pass). Riesling1's bright
   percussion would still pass any spectral check, so keep the wording "unsure" rather than claiming
   to know what leaks. Also lift `QUIET_DB` a little (−18 dB): the no-kick case was flagged at
   exactly −20.0 dB. At −18 dB, chardonnay1's claps (−18.4 dB) would also be flagged, which is
   fair because that song's snare sits in the kick stem. No real part sits between −18 and −11 dB.
3. **Default "Bass playing: on" masks the hats rows in Make (E8 by ear).** With the bed on, what
   A plays on a hats row correlates only 0.17–0.42 with the hats part on 2 of 3 loops: the
   bass is louder than the hats. The part is right but the listener hears mostly bass. *Fix:* bed
   off by default on hat / shaker / ride rows, or the bass ducked under A. This is an owner listen
   call (L306's intent).
4. **Riesling claps and the Tgheer kick still fail (E1, E2).** These are the model's own limits,
   unchanged from the spike: quiet snares under percussion, and a once-a-bar tom counted in the kick.
   Nothing in slice 1 makes them worse. Combined with problem 2, they are shown with no "unsure".
5. **Minor: one 29 ms underrun in 1 of 3 cold runs.** It came while the sandbox was preparing the loop
   (htdemucs separating and the drum model's WebGPU session being created together, before playback).
   It did not happen during any split. In the product the model loads while a loop fills and the
   live parts play, so watch it on the first-ever loop (worth one owner listen).

## Caveats on the passes

- E5 ran on the sandbox path: memory loop, no Deck, no tab capture, headless, `--mute-audio`
  (the audio graph renders; `playbackStats` counts its underruns). The real first-time path also downloads
  219 MB from the owner's model host (H9 is not set yet, so the model came from local disk). That
  download is not in these timings.
- E4's reference is fp32 ONNX-CPU, and the browser runs fp16, as in the gate.
- E8's correlation of 1.000 is partly by construction (A plays only the part). The meaningful checks are
  that the right part is routed per row and that the "for now" fallback says so.

## Not checked

- E7, E9, E13, E14: out of scope for this slice.
- E15's user-tester half (whether people read "Hats & shakers" as the hi-hat alone): for
  `user-tester`.
- E12: the older offline evals (`evals/lab/*.eval.ts`, `evals/make-layers/*.eval.ts`) were not re-run.
  The diff touches none of the code they cover.
- E5 on the real streamed path (SoundCloud Deck, tab capture) and with the model on a remote host.
- Listening by ear: no audio was played aloud. Contrast and whether the leak is audible are for the owner.

## Reproduce

```
pnpm -F 07-six-am dev                                    # port 3007
cd apps/07-six-am/evals/drum-split
export PW=<playwright-core> USERDIR=<scratch profile>    # USERDIR keeps the model cached (warm runs)
node slice1_browser.mjs <loop> "" app                    # E1-E3, E5, E6, E10 (+ exports parts)
node slice1_browser.mjs <loop> "drums=spike&quiet=1" spikedrums   # E4
NOGPU=1 node slice1_browser.mjs riesling1 "quiet=1" nogpu         # E11 (also "split=rough&quiet=1")
node slice1_make.mjs <loop>                              # E8 + Listen solo / mute
SPIKE_DIR=~/sixam-spike python make_constructed.py --register     # E15 constructed loops (back up loops.json)
SPIKE_DIR=~/sixam-spike python grade_slice1.py app       # scores -> ~/sixam-spike/out/slice1_app.json
```

Cost: $0 (no paid API). Time: about 20 s per loop per warm browser run (cold 40–60 s with the
htdemucs download), and about 3 min per loop for `grade_slice1.py` (the lag-aware leak fit). The
full grade took about 1.5 h of wall time.

## Re-check after 246d941

The fix round was pulled at `c563f95`. Changes: toms move to the hidden rest; the unsure rule gains a
spectral "muddy" check (claps > 25 % below 1 kHz, hats > 10 % below 2 kHz); the quiet line moves to
−18 dB; "Bass playing" is off by default on the hat, shaker and ride rows; the drum model loads only
after htdemucs has done the loop. Same setup as above. WebGPU was real on every model run
(`apple/metal-3`). The runs were 3 cold, 9 warm (the 5 real loops and the 4 constructed loops),
5 with `&drums=spike`, 3 in Make and Listen, and 2 without the model (rough and no WebGPU). The
spike comparison in `grade_slice1.py` now groups the spike's outputs the shipped way
(`HATS_GROUP=hh,ride,crash`).

| # | Check | Bar | Result after 246d941 | Pass/fail (before → now) |
|---|---|---|---|---|
| E1 | Kick | F ≥ 0.90, leak ≤ −15 dB on ≥ 3 / 5 | Unchanged: riesling1 0.977 / −24.9 and riesling2 0.904 / −23.8 pass; tgheer1 0.737 and tgheer2 0.708 fail on F; chardonnay1 (kick+snare) 0.896 / −20.8 reported. Equal to the spike | fail → fail (model limit) |
| E2 | Claps & snares | F ≥ 0.80, leak ≤ −10 dB where the clap is within 12 dB of the kick | Unchanged: Tgheer 0.949 / −16.7 and 0.958 / −16.9 pass; Riesling 0.479 / −4.7 and 0.262 / +0.2 fail | fail → fail (model limit) |
| E3 | Hats & shakers | F ≥ 0.70, leak ≤ −6 dB on ≥ 3 / 5 | **3 / 5**: tgheer1 0.777 / −6.7, tgheer2 0.725 / **−6.02** (0.02 dB of margin), chardonnay1 0.824 / −8.5 pass. riesling1 0.961 / +2.9 and riesling2 0.805 / +7.9 fail on bright and low percussion. Matches the spike's outputs grouped the same way (hh+ride+crash) to within 0.02 F and 0.2 dB | **fail → pass** (just) |
| E4 | Browser = reference | ≥ 40 dB SI-SDR | Computed in Python from the exported parts against the fp32 reference grouped the new way: kick 58.7–60.7, claps 43.3–55.3, hats **46.3–52.2** dB; rest against the reference's toms 9.8–15.2 dB (no bar). **The page's own `__drumsApart.e4()` hook now reads hats −3.6 to 12.2 dB**, because `dev.tsx` still adds toms to the hats reference. That is a stale grader hook, not a product fault | pass → pass (hook needs a fix) |
| E5 | Speed, no stutter | ≤ 20 s; 0 dropouts | Warm `readyMs` 10.4–11.6 s (9 runs). **Cold** (fresh profile, model loaded after htdemucs): 12.1–12.3 s, of which the split is 10.7–10.8 s and the model load from local disk about 1.3 s. Underruns: **0 in 3 / 3 cold runs over the whole run** (before: 1 in 3) and 0 during the split and hand-over in all 17 model runs. Long tasks during the split: 0 | pass → pass |
| E6 | Parts sum back | ≤ −30 dB | −120 dB (hook) on all 9 loops. Solo Drums after the hand-over: 1.000 on 3 / 3. Without the rest, the three parts now miss −10.4 to −19.6 dB on the real loops (was −24.6 to −28.5), because the toms went into the rest. See problem 3 | pass → pass |
| E8 | Make's Original, default bass settings | ≥ 0.9 with the row's part | **Hat / Open hat / Shaker / Ride rows** start with "Bass playing: off" and give **12 / 12 at 1.000** (3 loops). Kick and Clap rows start with the bass on: kick 0.968 / 0.910 / **0.472**, clap 0.973 / **0.581** / 1.000 (tgheer1 / riesling1 / chardonnay1). So 4 / 6 are ≥ 0.9; the misses are the bass masking riesling1's quiet snare and chardonnay1's kick. These are 1.5 s probes, so a sparse bass makes them depend on where the window falls. The routing is right: Listen "Only this" gives 1.000 on kick, claps, hats and drums on 3 / 3 loops, and every row's `original` names the right part. Before the split: "A · Original drums for now" on 3 / 3 | pass on routing; **default kick/clap rows 4 / 6** |
| E10 | Nothing uploaded | 0 bytes | 983 requests in 19 runs: 0 non-GET, 0 body bytes. Hosts: localhost and Hugging Face (htdemucs) only. The drum model was fetched once per cold profile and 0 times when warm, rough, or without WebGPU | pass → pass |
| E11 | No WebGPU | bands and "rough" | tgheer2, with `split=rough` and with real Chrome without WebGPU: "Drums rough split", Low / Mid / High band, bands sum exactly, model never requested | pass → pass |
| E12 | Old work | suite green | `pnpm -F 07-six-am test`: **64 files, 660 tests** (3 new). `tsc` and `eslint` clean. The fix touches only `drum-split.ts`, its test, the worker, `transport.ts` and `make-drums.tsx` | pass → pass |
| E15 | Honest labels (agent part) | an unsure part says so; no false alarms | **Catches 8 / 10 bad parts** (before: 4 / 11). On the real loops: riesling1 claps (muddy, 33 %), riesling2 claps (32 %), riesling2 hats (13.5 %) and chardonnay1 claps (quiet −18.4 dB, 64 % low; its snare sits in the kick stem) are flagged. **Missed: riesling1 hats** (+2.9 dB leak; bright percussion, 4.6 % low). Constructed loops: no clap → claps flagged (quiet −22.1, muddy 31 %); no kick → kick flagged (quiet −20.0, now 2 dB inside the line); kick only → claps and hats flagged; **no hats → not flagged** ("Hats & shakers" −13 dB, all bright percussion, 3 % low). **False alarms: 0 / 7** real parts that pass their bar, and 0 / 6 normal parts in the constructed loops. Margins: passing claps 13–14 % against 25 %, failing claps 31–33 %; passing hats 1.9–3.5 % against 10 %, failing riesling2 13.5 % | fail → **mostly fixed** (8 / 10, 0 false alarms); the 2 misses are bright percussion that no spectral check can see |

Tgheer's kick (fails E1 on F because of ElecDrum1's quiet once-a-bar hit; leak −21 dB) is still not
flagged. The rule has no check for the kick, and that hit is 15+ dB down (Faud 0.88–0.91).

### Still failing, and whether it is fixable

Fixable (product or grader code):

1. **Default bass under the Kick and Clap rows (E8).** With "Bass playing" on by default, riesling1's
   clap row correlates 0.58 with the claps and chardonnay1's kick row 0.47 with the kick, because
   the bass is louder than the part. *Fix:* duck the bass under A (for example −10 dB under the
   part's level) instead of a plain on/off, or start the Clap row off as well. Owner listen call (L306).
2. **Stale E4 hook.** `src/app/dev/drums-apart/dev.tsx` `refs()` still sums `toms` into the hats
   reference, so `__drumsApart.e4()` reports hats at −3.6 to 12.2 dB. *Fix:* sum `hh + ride + crash`
   only (one line). Grader-only code.
3. **The bigger hidden rest drops out on any solo or mute (E6 by ear).** The rest is now −10.6 dB of
   the drums on Tgheer (was −25.6). It is 62 % clap energy, at −10.5 dB under the claps part, plus
   35 % of the low tom-like ElecDrum hits. So "Only this" on Claps & snares plays a slightly thinner
   clap than the full kit, and the ElecDrum toms play in no part alone. The sum is exact and the
   bars pass. *Options:* fold the toms output into Claps & snares only when it correlates with the
   snare output (Tgheer), or accept it. Owner's ear.
4. **Grader-hook race (minor):** `drumsDo.bed(x)` called in the same tick as `drumsDo.open(row)` sets
   the bed of the row that was open before, because `setBed` closes over the old `open`. This does not
   affect people, who click the button on the row they see. Only scripted grading trips on it (the
   bed-off and bed-on sweeps in this re-run are skewed by it; the default sweep is clean).

The model's own limits (no product fix expected):

- E1 Tgheer kick (ElecDrum1 inside the kick) and E2 Riesling's quiet snares under percussion. The
  numbers are the spike's to within 0.02 F.
- E3 Riesling hats (bright and low percussion loops land in hh). E3 now passes at 3 / 5, but
  tgheer2's −6.02 dB has no margin.
- E15's two misses: bright percussion in "Hats & shakers" is spectrally a hat. Only a part-specific
  model or an onset-pattern check could catch it, and that is research, not a tweak.

Not re-checked: anything listed as not checked above. Cost: $0. Time: about 50 min of wall time.
