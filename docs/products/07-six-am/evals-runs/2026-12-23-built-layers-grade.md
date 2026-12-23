# Built layers: independent grade (23 Dec 2026)

Graded by the data-evals agent, which did not build this. App code was not changed. All sound stayed in page memory; only numbers left it.

**In short:** the claim holds for bass, hats and melody. It does not hold for kicks (built wins 3 of 7 sections) or claps (3 of 7). The closeness score ranks whole sounds sensibly, but a drum row's score can't be trusted: it compares one hit and ignores missing hits and level. A listener would notice four faults, listed under question 3.

## What was run

Four songs, seven sections, 11 runs with the real app on the sandbox:

| Song | Sections | Tuned on? |
|---|---|---|
| Lost in the Loop | Drop 1 (3 runs), Build 2 | yes |
| Symphony No. 5 (Kolter) | Drop 1 (2 runs), Drop 2 | no |
| What's a Girl to Do (KI/KI) | Drop (2 runs), Breakdown | no |
| Alien Superstar (MikeQ) | Drop | no |
| It Just Won't Do (Mason Flint) | not run: the app asks for a new listen (old tempo bug) | no |

## Yardstick (written before any app number was opened)

- **D, distance in dB, lower is better.** 40 mel bands, 30 Hz to 16 kHz, 2048-sample frames every 512. Built is set to the original's loudness first. D is the mean difference over cells where either sound is within 40 dB of the original's peak.
- **Nearer** means D lower by at least 0.3 dB. Less is a tie.
- **Onset match**: correlation of the attack envelopes, best lag within 60 ms. The lag is the timing shift.
- **Level**: RMS against the original's part. **Faults**: samples at or over full scale, and the jump at the loop join.
- **Best library sound**: the one with the lowest D on the same notes, out of 15 synth basses, 20 drum sounds per row (plus the best 3 with suggested knobs), and the 4 melody sounds. This is stricter than the app, which compares 3 basses.
- Added after the first runs, for diagnosis only: D on loud frames, error per band, and a count of missed and extra hits (matched within 45 ms).

**Sanity checks passed.** Original against itself: 0. Shifted by 30 ms: lag reads 30. Against another part: 24 to 33. Against its own other half: usually 3 to 24, a guide to how much a part varies by itself.

## 1. Is built nearer than the best library sound?

D as built / best library. First run of each section.

| Section | Bass | Kick | Clap | Hat | Melody | All together |
|---|---|---|---|---|---|---|
| Lost, Drop 1 | **8.3** / 16.2 | **4.8** / 7.7 | **12.8** / 14.8 | **6.1** / 10.3 | **8.2** / 15.9 | **5.6** / 9.6 |
| Lost, Build 2 | **18.6** / 23.7 | **5.4** / 9.4 | **16.5** / 17.5 | **8.3** / 11.0 | **7.7** / 13.4 | **8.0** / 11.1 |
| Kolter, Drop 1 | **9.8** / 13.3 | 8.2 / **7.3** | 22.1 / 22.5 (tie, see note) | **7.1** / 10.3 | **6.8** / 12.5 | **6.0** / 8.3 |
| Kolter, Drop 2 | **9.1** / 13.5 | **5.8** / 7.5 | 31.1 / 30.8 (tie) | **4.6** / 9.9 | **7.1** / 12.4 | **5.8** / 8.1 |
| KI/KI, Drop | **9.7** / 13.1 | 11.2 / **8.5** | 13.5 / **9.6** | **5.7** / 8.5 | **5.1** / 8.2 | **4.4** / 5.1 |
| KI/KI, Breakdown | 12.5 / 12.3 (tie) | 11.9 / **9.5** | 11.6 / **11.3** | **14.3** / 15.8 | **6.0** / 9.7 | 11.8 / **8.0** |
| MikeQ, Drop | **12.3** / 15.7 | 10.5 / **9.5** | **7.9** / 9.1 | 13.8 / **10.7** | **6.6** / 10.5 | 8.8 / **7.4** |
| **Built wins** | **6 of 7** | **3 of 7** | **3 of 7** | **6 of 7** | **7 of 7** | **5 of 7** |

Note: Kolter Drop 1's clap was 0.32 nearer in run 1 and 0.01 further in run 2, so it is counted as a tie.

- **Chords and lead can't be graded apart**: the original has them in one part. Leaving either out made the match worse in all seven sections, so both earn their place.
- **Bass**: nearer overall, but the attacks match poorly on the songs it was not tuned on (0.14 to 0.29, against 0.46 to 0.59 on Lost). On MikeQ the best library bass matches the attacks better (0.50 against 0.25).
- **Kick on KI/KI**: in the second Drop run the built kick had 50 attacks where the original has 33. It is too strong in the lows and too weak in the mids.
- **Clap on KI/KI**: the hits themselves are nearer than the library's (5.4 against 8.6). It loses in the gaps, where it leaves 12 to 14 dB too much sound in the mids.

## 2. Can the shown closeness be trusted?

**Whole layers and the whole mix: mostly.** The app and this yardstick agree that built beats library for bass and melody (one tie), and the two sections with the lowest "All" scores among the untuned songs (61 and 71) are the two where the built mix loses.

**Drum rows: no.**

| Case | App shows | Measured here |
|---|---|---|
| Kolter Drop 1, clap | 77 and 78 | D 22 and 26. In run 2, 22 of 34 claps were missing |
| Kolter Drop 2, clap | 53 | D 31. 31 of 37 claps were missing |
| KI/KI Drop, clap | 83 | D 13.5; a library side stick reaches 9.6 |
| KI/KI Breakdown, hat | 84 | D 14.3 |
| MikeQ Drop, hat | 73 | D 13.8, and 6.9 dB too loud |

The cause is in the code (`rowCloseness` in `drums-make.ts`): it measures one hit against the original's hits. Its own comment says pattern and level are left out. The app also picked the built kick in all four sections where a library kick was nearer by D.

**The melody score hides a level fault.** It takes loudness out first, so the KI/KI Breakdown melody scores about 75 while it is nearly silent.

## 3. What would a listener notice?

| Check | Result |
|---|---|
| Silence | One near-silence. **KI/KI Breakdown: the melody is 18.7 dB too quiet**, and 13.8 dB in a second run. The level match stops at its +24 dB limit (`gainToLevel` in `level.ts`); the page reported exactly 24 |
| Level over 3 dB off | Claps too quiet: Kolter -4.4, -6.3 and -8.7 dB, Lost Build 2 -5.9 dB. MikeQ hats +6.9 dB. KI/KI Drop clap +3.1 dB in one of two runs. Bass always within 1 dB |
| Clipping | **The built mix goes over full scale on Lost, Kolter and MikeQ**: peaks 1.29 to 1.69, 2,300 to 10,000 samples per loop. The originals peak at 1.00 to 1.09 with 0 to 70. The built bass alone peaks at 1.20 to 1.45 on Lost (original 0.87) |
| Click at the loop join | None. Largest jump was 1.2 times a normal loud step (the bar was 3) |
| Timing over 15 ms | None that can be trusted. Drums and melody are within 11 ms. MikeQ bass reads 15 ms and KI/KI Breakdown bass 34 ms, but their attack match is too weak (0.25 and 0.14) for the lag to mean much |

On clipping: the page plays the mix at full level (played level -15.1 dB, mix -14.7 dB) and the code has no limiter before the output. The speaker output itself was not recorded.

## 4. Build the whole song

Tested on KI/KI, which had no rebuild yet.

- **First press: pass.** 16 blocks, every one in the right row, and starting and ending with its section. Every section the map marks for a layer got it.
- **The map decides where parts go, and it can be wrong.** The 92-bar Breakdown got no chords or lead, although the looped part of it has a clear melody (4 dB under the kick).
- **Second press: nothing the user placed changed.** Six edits were planted through the sandbox API: a moved and shortened kick, an own sound in a slot, a slot left empty on purpose, a deleted lead, a removed bass, and a bass stretched over two sections. No block, sound or empty mark was altered.
- **But two blocks were added:**
  - A bass was laid on top of the stretched one, so bars 13 to 24 play two basses. A slot only counts as filled if a block starts inside it. I did not check whether the Studio's own controls allow such a stretch.
  - The deleted lead came back, because it was deleted rather than marked "leave empty".
- **Each press after a reload saves all six sounds again**: the library went from 6 to 12 to 18.
- **The Studio loses the song's balance.** Each row plays at a fixed level, whatever was measured. Rendered passes read kick -21, bass -23 and hats -29 dB; the clap figure below comes from the code (-25).

| Under the kick, dB | Lost Drop 1 | Kolter Drop 1 | KI/KI Drop | Studio, always |
|---|---|---|---|---|
| Claps | 20 | 18 | 15 | 4 |
| Hats | 18 | 16 | 12 | 8 |

So claps come out 11 to 16 dB too loud against the kick, and hats 4 to 10 dB.

## 5. Repeatability

- **Lost Drop 1, three runs: pass.** D moved by at most 1.1 on any layer, every winner stayed the same, and "All" showed 80, 79, 79. Playing run 2's bass and melody beside run 3's: D 2.0 and 2.7, no shift, level within 0.1 dB.
- **KI/KI Drop, two runs: the scores jump.** The kick's went from 57 to 33 and the clap's from 83 to 63. By D both runs were about equally poor (11.2 and 12.0; 13.5 and 14.5).
- **Kolter Drop 1, two runs:** the clap reader found 16 hits, then 12.

## Not checked

- **By ear.** Nobody listened. D is a stand-in for hearing, and a small D gap may not be audible.
- **Mason Flint**, which needs a new listen.
- **Chords and lead separately**, and the closeness of built effects (Kolter's built hit is in the built mix but not in the library mix).
- **Two sampled basses** (electric finger, electric bright), whose recordings were not loaded.
- **Separation errors.** The "original" kick, clap and hats are the app's own split, so bleed in them counts against built and library alike.
- **Sound differences between runs** for drums, beyond the numbers above.

## Left behind

The sandbox holds a "KI/KI, rebuilt" track with the planted edits and 12 KI/KI sounds. Scripts and raw numbers are in `/private/tmp/claude-501/s/356441681962/scratchpad/grade` (temporary). No paid API calls were made.

---

## After the fixes (same yardstick and scripts, run by the PM, not by the independent grader)

Two rounds, 23 Dec, 01:20–02:26. D as built (or what the app picked) / best library sound.

| Section | Bass | Kick | Clap | Hat | Melody | All together: before | after |
|---|---|---|---|---|---|---|---|
| Lost, Drop 1 | 8.8 / 17.5 | 4.8 / 7.8 | 7.8 / 10.7 | 5.9 / 10.3 | 8.9 / 16.9 | 5.6 / 9.6 | **5.1** / 9.6 |
| Lost, Build 2 | 18.4 / 21.7 | 5.3 / 9.4 | 11.6 / 12.0 | 8.1 / 11.0 | 7.7 / 13.8 | 8.0 / 11.1 | **7.7** / 9.8 |
| Kolter, Drop 1 | 9.7 / 13.4 | 8.2 / **7.3** | 5.7 / 10.2 | 7.3 / 10.4 | 7.1 / 12.2 | 6.0 / 8.3 | **4.2** / 7.3 |
| Kolter, Drop 2 | 9.0 / 12.2 | 6.3 / 7.9 | 6.5 / 9.3 | 4.6 / 9.3 | 7.2 / 11.4 | 5.8 / 8.1 | **3.8** / 6.1 |
| KI/KI, Drop | 8.2 / 13.0 | 11.6 / **8.5** | side stick 8.7 | 5.9 / 8.6 | 5.0 / 7.8 | 4.4 / 5.1 | **4.7** / 5.1 |
| KI/KI, Breakdown | 11.0 / 12.5 | 12.1 / **9.7** | side stick 10.1 | 15.6 / 16.9 | 6.0 / 9.2 | 11.8 / 8.0 | **6.1** / 7.5 |
| MikeQ, Drop | 10.8 / 13.5 | 9.5 / **8.6** | 8.1 / 9.8 | modular 11.8 | 6.4 / 12.7 | 8.8 / 7.4 | **6.2** / 7.7 |

- **The built mix is nearer than the library mix in 7 of 7** (5 before).
- **Fixed:** claps missing (Kolter: all 33 heard, 17 before), KI/KI's silent melody (level now +0.4 dB), every row's level within 1.7 dB, no peaks over full scale when it plays (limiter; unit-tested, speaker output not recorded), the Studio's balance (read from the saved song), a second press saves nothing when nothing is empty.
- **Not fixed: the kick.** On this yardstick a library kick is nearer in 4 of 7 (KI/KI twice, MikeQ, Kolter Drop 1), while Six AM's own whole-loop measure still puts the built one first. The two measures disagree, so only ears can settle it.
- **Three songs never tried before**, app's own measure only: Mason Flint 80, Fovos 80, Retrouve 80 out of 100; built won every layer.
