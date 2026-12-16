# Phase 8 final regression grade (data-evals, 16 Dec)

Grader: data-evals (did not build it). Commit graded: **28c5951**, run from a scratch checkout
outside the repo, which has since been removed. I used a dev server on :3027 for the hooks and a
production build (`SIXAM_LOCAL_FILES=1 next build && next start -p 3027`) for E9 and the owned-song
states. The browser was headless Google Chrome with a real WebGPU adapter (apple/metal-3).

Everything ran in the sandbox: the `/dev/drums-apart` loops, `/dev/own` (namespace `own-sandbox`),
access code `test-code` on a server with no ACCESS_CODE, Supabase or model keys, and throwaway
Chrome profiles (deleted). No paid API calls.

For E12 the reference is the live code: a second scratch checkout of `main` (d7b52f4), also removed.

Data used:
- 5 multitrack loops (tgheer1, tgheer2, riesling1, riesling2, chardonnay1), as in every slice grade.
- 3 sandbox songs (6-min WAV, 2:34 MP3, 1:32 AIFF from `own-test/make.py`).
- 6 seeded maps and 5 sandbox sounds for E12.
- The real drum Save body.

## Table

| Eval | Bar | Final number | Evidence | Pass/fail | Change since the slice grades |
| --- | --- | --- | --- | --- | --- |
| E1 Kick | F ≥ 0.90, leak ≤ −15 dB on ≥ 3 / 5 | **2 / 4** scorable (riesling1 0.977 / −24.9, riesling2 0.904 / −23.8); tgheer1 0.737, tgheer2 0.708 fail on F | `grade_slice1.py f16` (`~/sixam-spike/out/slice1_f16.json`) | **fail** (model limit) | **Identical** to the slice 1 re-check (r2), to the third decimal |
| E2 Claps & snares | F ≥ 0.80, leak ≤ −10 dB where the clap is within 12 dB of the kick | Tgheer 0.949 / −16.7 and 0.958 / −16.9 pass; Riesling 0.479 and 0.262 fail | same | **fail** on Riesling (model limit) | Identical |
| E3 Hats & shakers | F ≥ 0.70, leak ≤ −6 dB on ≥ 3 / 5 | **3 / 5** (tgheer1 −6.66, tgheer2 **−6.02**, chardonnay1 −8.50) | same | **pass**, with no margin on tgheer2 | Identical |
| E4 Browser = reference | ≥ 40 dB SI-SDR vs fp32 ONNX reference | kick 58.7–60.7, claps 43.3–55.3, hats 46.3–52.2 dB (5 loops, `&drums=spike`) | exported parts vs `A/mdx23c` | **pass** | Identical |
| E5 Speed, no stutter | ≤ 20 s after the loop is in memory; 0 dropouts | Warm `readyMs` **10.5–16.7 s** (10 runs). **Cold** (3 fresh profiles): **11.6–12.3 s**. 0 underruns in the 10 shipped-pipeline runs, the 3 cold runs and 90 s of an owned loop playing while the 6-min WAV split (9 % → 56 %, 59 htdemucs windows). There, audio clock vs wall clock stayed within −3 / +38 ms, with 2 long tasks of 62–63 ms. **One 23 ms underrun** in one of the 5 `&drums=spike` dev runs (tgheer2, 1 s after the loop was in memory) | `slice1_browser.mjs`, `grade_slice3.mjs add` | **pass** (shipped path); one dev-path dropout noted | Warm upper end rose from 11.6 to 16.7 s, still under the bar; cold unchanged. The dev-path underrun is new |
| E6 Parts sum back | drums = Σ sub-parts within −30 dB | Loops: **−120 dB** on 10 / 10 runs (−10.4 to −19.6 dB without the rest). Owned: holds by construction (drums are played as the sum). The seven parts vs the file: −26.5 dB (WAV) and −28.9 dB (MP3); 0 clipped samples; stored frames = decoded frames | hook, `grade_slice3.mjs e6` | **pass** | Identical |
| E7 Melody & FX views | Held vs Struck, Wide vs Centre, bands ≥ 6 dB on the matching stems | Rule from slice 2 applied to both runs: Held 16 / 24, **Struck 0 / 32**, **Wide 6 / 30**, Centre 20 / 20, **Low 6 / 15**, Mid 44 / 50 | `grade_slice2.py f16` vs `slice2_s2.json` | **fail** (Struck, Wide, Low) | Low went from 4 to 6 / 15 and Mid from 48 to 44 / 50, from moving the band edges to 250 Hz / 2.5 kHz (e804836). Otherwise unchanged |
| E8 Drums rows | ≥ 0.9 with the row's part; says so before the split | With bass off: **18 / 18** rows (3 loops × 6), min 0.964. Hat, Open hat, Perc and Ride rows, which start with bass off by default: **12 / 12 ≥ 0.995**. With defaults, Kick reaches 0.997 / 0.994 / **0.852** (chardonnay1) and Clap, whose bass starts on, reaches 0.996 / **0.524** / **0.422** (riesling1, chardonnay1). Before the split: "A · Original drums for now" on 3 / 3 | `slice1_make.mjs` | **pass** with bass off; **defaults fail 3 / 18** | Unchanged from the slice 1 re-check: the bass played by default still masks Kick and Clap on two loops |
| E8 Hear whole kit | A plays the whole drums with Whole kit on | **9 / 9 at 0.970–1.000** vs drums (Kick, Clap and Hat rows × 3 loops). `aria-pressed=true`. A reads "A · Original drums . All the original drums: Whole kit is on." Turning it off goes back to the row's part | the real button, clicked | **pass** | New check |
| E8 Melody / FX aids | ≥ 0.9 with the view's part, with **default** settings | **84 / 84** (Melody and FX × 7 views × 3 loops, default and bed-off sweeps); default min 0.94. Drums under A are off under every aid view (0 / 84 on) and on under Whole. Before the aids are ready: "A · Original melody" / "A · The drop as is" | `slice2_make.mjs` | **pass** | Unchanged from the slice 3 re-check |
| E9 Owned song | 6-min file splits through; cancellable; reopen ≤ 3 s with 0 model runs; Remove frees storage | 6-min WAV kept in **2 min 53 s** (with 90 s of playback alongside); MP3 86 s; AIFF 94 s. **Production** reopen, 2 passes: **141–151 / 42–44 / 44 ms**, at most 202 ms from navigation start, **0 model runs** at open and after 6 s of playback. Dev: 168 / 27 / 28 ms. Cancel (now on the song's row): 5 files to 0, row gone, total back to the byte. Remove: 0 files, row gone, 192.7 MB freed | `grade_slice3.mjs add / reopen / states` | **pass** | About 1.8× faster splits than slice 3 (warm profile, Ears model cached). Cancel moved from the job chip to the row on All tracks (U10), so my script now clicks the row's button |
| Storage: list vs OPFS | equal | Equal for kept, cancelled, removed and "parts gone" songs. **Not equal for a split stopped during the drums stage**: list 3,030,569 B, OPFS **111,410,729 B**, because bass, other, vocals and drums were already written. Remove and Split again both free it | `stored()` on production | **fail**, one state | New finding. Slice 3 stopped it during "parts", where the partial files were 0 B |
| Stopped / parts gone | honest row and Lab | "Split stopped when the page closed · Split again". "Parts gone · Split again", and the Lab offers Split again. Split again: kept, 9 files, 85 s | production | **pass** (words) | Identical |
| E10 Nothing uploaded | 0 bytes of audio in any request; owned parts only in OPFS | **804 requests in 19 loop runs: 0 non-GET, 0 body bytes.** Hosts: localhost and Hugging Face. Owned songs: 0 POST during add, split, reopen and play. The rebuild PUT is 1,934 B of JSON: name "Night Drive, rebuilt", bars, bpm, key, lanes, ids, and per section `has` + `split` (new). **Drum Save on a /dev loop**, with the key (E minor) and with `&key=none`: one `POST /api/sounds` of 552 B JSON each (name, preset, knobs, the 4 kick hits, bpm, source title / url, tags), 201 Created. With `&key=none` the key is the placeholder `"C"`. **Bass with `&key=none`**: Save stays disabled and says "can't save: Six AM found no key in this song, and a saved bass needs one…". 0 requests | request logs | **pass** | Drum Save without a key is new and works. The README now lists the song name and id (the slice 3 finding is fixed) |
| E11 No WebGPU | bands play and say "rough" | Real Chrome with `--disable-webgpu --disable-gpu`: method `bands`, "Drums rough split", "Low band · mostly kick", "Mid band · mostly claps"; ready 122 ms after the loop was in memory; model never fetched | `NOGPU=1 slice1_browser.mjs riesling1` | **pass** | Identical |
| E12 Old work unchanged | suite green; old sounds, tracks, rebuilds identical | **674 / 674 tests** (65 files), `tsc` and eslint clean. **Diff check against the live code (main d7b52f4):** I put the same inputs through both: 6 seeded maps (176 / 96 / 64 / 16 / 48 / 600 bars, with and without chords, part levels or key, SoundCloud, local and own ids), 5 sandbox sounds and the real drum Save body. For each I compared parseMap, rebuildDoc, parseDoc of the rebuild, every slot hint, and parseNewSound. **8 / 8 outputs identical**, and the drum Save body with key "C" parses the same in the live code | `evals/drum-split/e12_diff.mts`, base vs new | **pass** | Suite was 673 in slice 3 (+1). The diff check is new |
| E15 Honest labels (agent part) | an unsure part says so; "Hats & shakers" ≠ the hi-hat | The unsure flags are the same as the slice 1 re-check: riesling1 claps (muddy), riesling2 claps + hats (muddy), chardonnay1 claps. No false alarm on Tgheer. Hats' tip: "All the high sounds together: hi-hats, shakers and rides". No label says "hi-hat" alone or "the pad". The aid lines are "pads, chords, risers / the attack of each hit / often the lead / **left vs right** (was 'what differs left and right') / deep body / where chords sit / air and shimmer". The Hz tips match the measured −6 dB edges | `slice2_make.mjs` words, run.json `unsure` | **pass** ("often the lead" is hedged; the tester's call) | Wide's line is shorter; otherwise unchanged |

## Fixable

1. **A split stopped during the drums stage hides about 108 MB.** The row and the heading say 3 MB
   while OPFS holds 111 MB (the finished bass, other, vocals and drums parts). This was measured
   on the production build. Fix: when `checkSongs` turns a song "stopped", delete its partial
   parts (the failure path already does this) or count them. Remove and Split again do free the
   space, so nothing is lost for good.
2. **The bass is on by default under the Clap row (and is heard under Kick on chardonnay1).** A
   then misses its part on 3 / 18 default rows (0.42–0.85). This is the same finding as the slice 1
   re-check, still open. Bass off by default on Kick and Clap, as on the hats rows, would make it
   18 / 18.
3. E5 warm runs reached 16.7 s (bar 20 s), and there was one 23 ms underrun on the dev-only
   `&drums=spike` path. Neither fails the bar on the shipped path. Worth one owner listen on the
   real Mac while a split runs.

Model limits, not fixable here: E1 2 / 4 and E2 on Riesling (unchanged since the spike), E3 with
no margin on tgheer2, and E7 Struck / Wide / Low (HPSS and mid/side on htdemucs' "other").

## Guardrails

- No owner data touched. Writes went only to `own-sandbox` and the dev server's in-memory store, in
  deleted profiles.
- 0 paid API calls: no Anthropic, Stability or Supabase keys on the scratch server.
- 0 audio bytes in any request. The only bodies are the rebuild's 1.9 kB JSON and the drum Save's
  552 B JSON.
- No audio, model or test file committed. Exports went under `~/sixam-spike/out/`.
- Both scratch checkouts (`fgrade` at 28c5951, `base12` at d7b52f4) are removed and pruned, and my
  :3027 servers are stopped. The tester's :3037 was not touched.

## Cost and time

$0. About 75 min wall time in total:
- loop batch (5 loops × 2, 3 cold runs, no-GPU, 6 Make runs): about 35 min
- owned songs (add with E5, E6, server, reopen): about 8 min
- Save checks: about 4 min
- production build, reopen ×2 and states: about 10 min
- scoring: about 5 min

## Not checked

- Commits after 28c5951. The branch already has 9793aa6 (Melody knob fit, sticky part tabs, Vocals
  dimmed). It touches Make Melody and the tabs, not the split or the storage; it is not graded here.
- E12 against the owner's real saved tracks and sounds (they are in his store; I used seeded maps
  and the sandbox sounds instead).
- A drum Save PATCH (rename) and Save on an owned song.
- E5 on the owner's own Mac and with a streamed song's live Lab during a split (the `foregroundBusy`
  path).
- E13 / E14 / E15's tester half (user-tester and critic).

## Re-run

```
# scratch checkout of the commit (own pnpm install), next dev -p 3027, then in apps/07-six-am/evals:
AIDS=1 node drum-split/slice1_browser.mjs <loop> "" f16                        # E1-E3, E5, E6, E10 (+ aids for E7)
node drum-split/slice1_browser.mjs <loop> "drums=spike&quiet=1" f16spike       # E4
USERDIR=<fresh> NOEXPORT=1 node drum-split/slice1_browser.mjs tgheer1 quiet=1 coldN   # E5 cold
NOGPU=1 NOEXPORT=1 node drum-split/slice1_browser.mjs riesling1 quiet=1 nogpu  # E11
node drum-split/slice1_make.mjs <loop>     # E8 drums rows + Hear whole kit
node drum-split/slice2_make.mjs <loop>     # E8 Melody / FX, E15 words
node drum-split/save_check.mjs tgheer1 drums [key=none]; node drum-split/save_check.mjs tgheer1 bass key=none
node own-songs/grade_slice3.mjs add|e6|server|reopen|states   # E5 with an owned song, E6, E9, E10 (states on next start)
SPIKE_DIR=~/sixam-spike python drum-split/grade_slice1.py f16; python drum-split/grade_slice2.py f16
```
