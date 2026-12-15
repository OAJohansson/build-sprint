# Phase 8 slice 3 grade: Songs you own (data-evals, 15 Dec)

Grader: data-evals (did not build it). Code: 982e51a plus 01f060a, run from a scratch checkout outside
the repo (removed afterwards). Dev server on :3027, then a production build (`SIXAM_LOCAL_FILES=1 next
build && next start -p 3027`) for E9. Headless Google Chrome with a real WebGPU adapter (apple/metal-3),
in a fresh profile that was deleted afterwards. Sandbox only: `/dev/own`, namespace `own-sandbox`, ids
`own:sb:…`, access code `test-code` on a server with no keys. Nothing went into the owner's `own`
namespace. No paid API calls.

In scope: E9, E6 on the owned parts, an E1–E3 spot check (whole-song split vs loop split), E10 / H7,
stored bytes vs the list, Cancel and Remove, the stopped and parts-gone states, AIFF / MP3 decoding,
E5 while a split runs, E12, and a re-check of slice 2's E8 and E15 after e804836.

## Dataset

There are 3 test files in `~/sixam-spike/own-test`, built by `make.py` from the spike's licensed
loops. Each file is made of known loop segments, so its parts can be scored against the same truth
as the loop split.

| File | Size | Length | Made of |
| --- | --- | --- | --- |
| Night Drive (6 min test).wav | 63.1 MB, 16-bit | 5:58 | 11 Tgheer loops (variants with no kick and no clap), 10 ms fades at each edge |
| Sunday Riesling (test).mp3 | 3.0 MB | 2:34 | riesling1, riesling1 with no hats, riesling2, riesling1, riesling2 |
| Chardonnay Sketch (test).aiff | 16.3 MB, big-endian 16-bit | 1:32 | chardonnay1 ×3 |

The spot check uses 5 segments: tgheer1 and tgheer2 from the WAV, riesling1 and riesling2 from the
MP3, and chardonnay1 from the AIFF. They are compared with the slice 1 loop split after 246d941 (tag
`r2`).

## Results

| Eval | Metric | Bar | Result | Pass/fail |
| --- | --- | --- | --- | --- |
| E9 split once | a 6-min file splits through; time per stage | completes, cancellable | The 6-min WAV was kept in about **3 min 05 s**: decode 0.1 s, analyse 1.7 s, parts 56 s, then drums. It shared the machine with a playing Lab for 90 s of that. The 2:34 MP3 took 126 s (analyse 1.7 s, parts 27.6 s, drums about 97 s). The 1:32 AIFF took 147 s, of which analyse was 47.7 s because the Ears model loaded cold. Split again from the kept copy, with warm models: 87 s for the MP3 | **pass** |
| E9 reopen (dev) | `__sixamOwnOpen.ms` after a reload; model runs | ≤ 3 s, 0 runs | 156 / 25 / 27 ms; runs {separate 0, drumSplit 0, ears 0}. Still 0 after playing an 8-bar loop for 6 s, with drums and aids ready (drums `method: model, readyMs 0`, aids `ready`) | **pass** |
| E9 reopen (production) | same, on `next start` | ≤ 3 s, 0 runs | Two runs: 147 / 18 ms and 143 / 31 ms (Chardonnay / Night Drive). The Lab is shown 37–169 ms after navigation starts. 0 model runs at open, and still none after 6 s of playback | **pass** |
| E9 cancellable | OPFS and list after Cancel (in the job chip) during "drums" | freed | Before Cancel, the folder held 5 files (source, bass, other, vocals, drums: 111 MB). After Cancel: **0 files, row gone, job null**. Totals returned exactly to the value before the add (635,241,931 B) | **pass** |
| E9 Remove frees storage | OPFS after `remove(id)` on a kept song | freed | 192,703,480 B removed. **0 files left, row gone.** The OPFS total went from 827,945,411 to 635,241,931 B; the browser's own `fileSystem` estimate fell by the same amount (to 635,245,401) | **pass** |
| Storage bytes vs list | list bytes = OPFS bytes per song, at every step | equal | **Equal at every check**: 3 kept songs, after Remove, after Cancel, after "parts gone" (165,608,440 = 165,608,440). The heading total matches the sum of OPFS bytes. The browser's estimate is 3.5–5 KB higher (folder metadata) | **pass** |
| Stopped state | reload during "parts" | row says so; Split again works | The row read "Split stopped when the page closed · Split again", 3 MB. The partly written parts were 0 bytes, so the list's 3 MB is true. Split again → kept, 9 files | **pass** |
| Parts gone | delete `kick.pcm`, reload, open | says so; offers Split again | The row read "Parts gone · Split again" (state `failed`, error `gone`). The Lab says "This song's parts are gone: the browser cleared them. Split it again from the copy kept here…" with a Split again button. No model ran on open | **pass** |
| E6 (whole song) | Σ seven stored parts vs the file as decoded, over the whole song | (E6 bar is drums = Σ sub-parts within −30 dB) | Kick + claps + hats + rest = drums **by construction**: `drums.pcm` is deleted and the drums are played as that sum, so the E6 bar holds exactly. Error of the seven parts against the source: **−26.5 dB (6-min WAV) and −28.9 dB (MP3)** over the whole song; this is htdemucs' own error, the same as in the loop Lab. The rest part sits 9.3 / 12.5 dB below the drums. 0 clipped samples in any part. Stored frames equal decoded frames (15,786,298 and 6,773,760) | **pass** |
| E1–E3 spot check | whole-song parts vs the loop split on the same audio (slice 1 grader) | match within run-to-run noise | WAV segments (tgheer1, tgheer2) and the AIFF segment: **F within ±0.03, leak within ±0.25 dB**, drums vs spike-drums 17.1–23.5 dB (loop split: 18.1–23.8). Verdicts are the same except **tgheer2 Hats**, which goes from pass to fail: leak −5.80 vs −6.02 dB, against a −6 dB bar it had no margin on. MP3 segments are worse: riesling2 Kick goes **F 0.904 → 0.857** (loses its pass), riesling1 Hats leak +0.4 dB, and drums vs spike 12.8–14.0 vs 17.1–18.5 dB. Likely cause: the MP3 itself. Its decode is 18.4 dB SNR against the float source (below), so the truth no longer quite matches the input. Pass count: E1 Kick 1/4 (loop split 2/4), E2 Claps 2/4 (2/4), E3 Hats 2/5 (3/5) | **same split on WAV / AIFF; MP3 lower** (see failure 1) |
| AIFF decode | app's `parseAiff` vs libsndfile and vs the float source | sample-exact | **Max abs difference to libsndfile 0.0** (4,064,256 frames, 44.1 kHz, 2 ch). 77.2 dB SNR against the float source, which is 16-bit quantisation | **pass** |
| WAV decode | browser decode vs libsndfile | sample-exact | Max abs difference 2.7e-5 (dither-level), 15,786,298 frames each. 76.0 dB SNR against the float source | **pass** |
| MP3 decode | browser decode vs libsndfile, lag, length | aligned, same length | **Max abs difference 1.3e-6**, lag 0, 6,773,760 frames: identical to the source length, so there is no encoder-delay offset. 18.4 dB SNR against the float source, the same as libsndfile; that is the codec, not the decoder | **pass** |
| E5 while a split runs | play an 8-bar loop in another owned song (AIFF) for 90 s while the 6-min WAV splits (stage parts → drums, 9 % → 51 %) | 0 dropouts | **0 underrun events, 0 ms underrun**. 0 long tasks. One long animation frame (84 ms, 7 ms blocking). Audio clock vs wall clock within −9 / +35 ms over 89 s. The loop stayed `memory` and kept playing. The split kept running: 58 more htdemucs windows and 4 drum chunks in those 90 s. It doesn't give way here because an owned song's Lab does no live separation. The job chip showed "about a minute left" at 9 %, then "2 min left" from 15 % to 51 % | **pass** |
| E10 / H7 nothing uploaded | every request body while adding 3 songs, reopening, playing, and opening the rebuild with `test-code` | 0 bytes of owned audio, map or analysis beyond the rebuild | **No POST at all** during add, split, reopen or play (135 requests, all GETs: page assets, the models from Hugging Face and `/dev/drumsep-spike/file/models`, the 3 sandbox test files). The full list is below this table | **pass** on audio; **README wording off** (failure 2) |
| E12 | full suite, typecheck, lint | green | **673 / 673 tests** in 65 files (660 before slice 3), `tsc --noEmit` clean, eslint clean | **pass** (suite only; see Not checked) |
| Slice 2 E8 re-check | A plays the chosen view, with **default** settings, Melody and FX × 7 aid views × tgheer1 / riesling1 / chardonnay1 | ≥ 0.9 | **84 / 84** (default and bed-off sweeps, Melody and FX); default min 0.98 (was 0 / 42 at 0.03–0.68). "Drums under both" is off under every aid view (`bedNow: false` in 84 / 84) and on under the whole view | **pass** (was fixable) |
| Slice 2 E15 re-check | words vs measurements | true | Band edges now cross at −6 dB where the tips say: at 250 Hz Low −6.0 / Mid −6.0 dB; at 2.5 kHz Mid −6.1 / High −5.9 dB. Low's tip now says "On some songs part of the bass ends up here too" (true: 62 % on Tgheer). Struck says "the attack of each hit … their ringing tail stays in Held". Wide says "A sound that is wide but similar on both sides stays partly in Centre". No label names "the pad". Centre's line is "often the lead": it is hedged, but it is the one place "the lead" appears on screen. That is for the tester to judge | **pass** |

What reaches the server for an owned song, measured with `test-code` on the dev server:

| Request | Body | What it carries |
| --- | --- | --- |
| `GET /api/sounds?source=own:sb:<id>&part=bass` / `drums` / `other` | none | the song id (saved sounds list per part) |
| `GET /api/mentor?thread=lab:own:sb:<id>` | none | the song id (Mentor thread) |
| `GET /api/tracks?id=<uuid>` | none | the rebuild's track id |
| `PUT /api/tracks?id=<uuid>` (on opening the rebuild) | 1,815 B JSON | **name "Night Drive, rebuilt"** (from the file name), bars 176, bpm 118, key E minor, lane list, `analysisId` and `mapId` = the song id, 6 section markers, and per section the parts it has (`has: ["kick","bass","hats"]`) |

No audio, no `song.json` and no analysis beyond tempo, key and sections leave the browser. The
Mentor's `learn` POST (on pagehide) did not fire in this run because no genre was typed.

## Worst failures (fixable first)

1. **MP3 songs split a little worse than the same audio as a loop (E1–E3 spot check).** On riesling2
   Kick, F drops from 0.904 to 0.857 and loses its pass. Drums vs spike-drums is 12.8 vs 18.5 dB. The
   browser's MP3 decode is exact (1.3e-6 from libsndfile), so the cause is the lossy file: 18.4 dB SNR
   against the source. It is not the whole-song pipeline, since the WAV and AIFF segments match the
   loop split within noise. Not a product bug. The bar is graded against truth from the WAV stems,
   so MP3 songs will always read a little lower. Worth one line in the Lab's tip for MP3 songs only if
   the owner hears it.
2. **The README says the rebuild sends "numbers only". It sends the song's name.** The PUT carries
   `"name": "Night Drive, rebuilt"`, which is the owner's file name. It also carries the song id in
   `/api/sounds` and `/api/mentor` query strings, which the README table doesn't list. Nothing here is
   audio, so E10 passes. But H7's promise ("nothing uploaded"), the row's "never uploaded" and the
   README should either name this or drop the title (for example, "Your song, rebuilt"). This is a
   one-line fix or a one-line doc change; the call is the PM's.
3. **tgheer2 Hats flips to fail on the whole song** (leak −5.80 dB vs bar −6). It had no margin on
   the loop split (−6.02). This is the model limit already logged in slice 1, not slice 3.
4. **The first song's analyse took 47.7 s** (AIFF, cold Ears model download) against 1.7 s warm. The
   progress weights assume 7 s for analyse. On a first-ever add, the bar sits at about 7 % for most
   of a minute and shows no time left. This is cosmetic; the tester may notice it.
5. **The ETA moves up mid-split.** It read "about a minute left" at 9 %, then "2 min left" from 15 %
   to 51 % while a Lab was playing. The weights (drums 69 %) are calibrated on one 2.5-min MP3. This
   is minor, and honest enough.

## Guardrails

- Owner's data untouched: every write went to `own-sandbox` in a throwaway Chrome profile (deleted).
  The server had no ACCESS_CODE or Supabase keys, so the rebuild PUT went to the in-memory store.
- 0 paid API calls. The scratch server had no Anthropic or Stability keys. The models came from
  Hugging Face and the local dev route.
- 0 bytes of audio in any request (0 POSTs; the one PUT is 1,815 B of JSON).
- No audio, model or test file committed. Exports went to `~/sixam-spike/out/own/` and
  `~/sixam-spike/out/<loop>/app/own/`.
- The scratch checkout `/private/tmp/…/scratchpad/s3grade` was removed and the git worktree pruned.
  The :3027 servers (dev, then production, then dev) are stopped.

## Cost and time per run

- Adding the three songs, including 90 s of E5 playback: about 6.5 min wall time. Reopen: about 40 s
  per pass (dev and production ×2). States (Remove, Cancel, stopped, Split again, gone): about 3 min.
  Spot-check scoring: about 2 min. E8 / E15 re-check: about 8 min. Production build: about 1.5 min.
- $0. No paid APIs.

## Not checked

- E12's "old sounds, tracks, rebuilds identical": not checked beyond the suite. I didn't diff a saved
  track or rebuild from before slice 3.
- Quota pressure. I didn't fill the disk to see what happens when OPFS refuses a write mid-split; the
  estimate's quota was 12 GB here.
- Two splits queued at once and a Cancel of a queued song (only a Cancel of the running one).
- Closing the tab during "save", and Safari / Firefox OPFS.
- The giving way to a live Lab (`foregroundBusy`) was not exercised. The E5 test played an owned
  song, which does no live separation. A streamed song's Lab during a split remains untested here.
- A real owner MP3 from a store (the test MP3 is an ffmpeg encode).

## Re-run

```
# scratch checkout of the commit, its own install, then:
PW=<playwright-core> USERDIR=<fresh profile> PORT=3027 node apps/07-six-am/evals/own-songs/grade_slice3.mjs add|reopen|export|e6|decode|states|server
SPIKE_DIR=~/sixam-spike python apps/07-six-am/evals/drum-split/grade_slice1.py own   # after writing the exported segments as WAVs
PW=… USERDIR=… PORT=3027 node apps/07-six-am/evals/drum-split/slice2_make.mjs <loop>  # E8 / E15 re-check
```
