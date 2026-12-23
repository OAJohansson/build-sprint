# 07 Six AM Phase 8 slice 2 ("Melody & FX listening aids"): data-evals grade (2026-12-15)

Grader: `data-evals`, who did not build the slice. Graded code: `67c3ea8`, pulled at `5da78ec`. The
bars come from `evals.md` (Phase 8) and were not moved. In scope: E7, E6 (aids), E5 (this slice),
E8 (Melody / FX), E10, E12, E15, and the tester's note about the Claps row on tgheer1.

**Setup.** A second checkout of the same commit (scratch, `pnpm install --frozen-lockfile`) ran
my own dev server on **:3027**. Next.js refuses a second dev server in one folder, and the user
tester's server on :3037 runs from the worktree. 5 of the 8 export runs used :3037 before it
stopped; the code was the same. Browser: installed Google Chrome, headless, `--enable-unsafe-webgpu`,
`--mute-audio`. WebGPU was real (`apple/metal-3`). The aid parts were read from the page's memory
(`LabTransport.loopAidPart`) by `evals/drum-split/slice1_browser.mjs` with `AIDS=1`, into
`~/sixam-spike/out/<loop>/app/s2/` (never the repo). Scripts: `grade_slice2.py` (E7),
`grade_slice2_inother.py` (what htdemucs keeps in "other"), and `slice2_make.mjs` (E8, Listen
solos, words). No paid API. No owner data.

**What the slice does** (`src/lib/lab/aids.ts`, in a worker): the looped "other" part is sorted three
ways. Held / Struck is HPSS (17 × 17 median, soft mask), with Struck = part − Held. Centre / Wide is
mid / side. Low / Mid / High uses Low = LP 250 Hz and High = HP 2.5 kHz, each a 2nd-order
Butterworth filtfilt run twice, with Mid = the rest.

## Results

| # | Check | Bar | Result | Pass/fail |
|---|---|---|---|---|
| E7 | Each aid moves each real stem's energy into the part it claims (5 loops, 3 songs; 61 stem-loops in "other") | the right part carries ≥ 6 dB more of the stem than the other part(s) | Counted on stems htdemucs keeps in "other" (within 3 dB; see metric below). **Held** on sustained stems: **10 / 12** (median +13.4 dB). **Struck** on struck stems: **0 / 21**; Held still carries +6.1 dB more of them at the median (range −1.6 to +19.8). **Centre** on near-mono stems: **11 / 11** (median −28 dB). **Wide** on wide stems: **5 / 19** (median +0.5 dB; only stems with side > mid pass). **Low** on low stems: **1 / 10** (median +1.3). **Mid** on mid stems: **28 / 30**. **High**: no high-dominant stem is kept in "other" (chardonnay1's 11_SFX loses 15 dB to htdemucs). Only 1 eligible case, so not scored | **fail** (Struck, Wide, Low) |
| E6 (aids) | each aid's parts sum to the "other" part | ≤ −30 dB | hook: −120 dB, every aid, 5 loops. Independently from the exported WAVs: Held/Struck −161 to −170, Centre/Wide −151, bands −152 to −158 dB | **pass** |
| E5 (aids) | aids ready; no dropouts or main-thread stalls while they build and swap in | 0 dropouts | Aids ready **1.5–1.9 s** after the loop is in memory (8 runs). Audio underruns: **0 / 8 runs**. Long tasks from 1.5 s before the loop enters memory until the drums are split: **0 in 7 of 8 runs**. One 289 ms task (no script attributed) came 6.1 s in, on the first run against the tester's server, and was not seen in 7 later runs. It is likely a dev-server compile; check it on a production build. Long animation frames near the swap: 57–65 ms with **0 ms blocking** | **pass** |
| E8 (Melody / FX) | A plays the chosen view (correlation with that view's part) | ≥ 0.9; before ready, says so and plays the whole part | With the drums under A off: **42 / 42 at 0.95–1.00** (7 aid views × Melody and FX × tgheer1, riesling2, chardonnay1). The words follow ("A · Original held sounds" … "high band"). Before the aids are ready, A reads "A · Original melody" / "A · The drop as is" and the menu says "being made". **With the default "drums under both: on", 0 / 42 reach 0.9**: 0.03–0.68 (High 0.12–0.22), because the drums are louder than any single aid part | routing **pass**; **default fails** |
| H3 (Listen) | "Only this" on each aid part plays that part | — | **21 / 21 at 0.999–1.000** (7 parts × 3 loops) | pass |
| E10 | nothing uploaded | 0 bytes; nothing stored | 445 requests in 8 runs: 0 non-GET, 0 body bytes. Hosts: localhost and Hugging Face (htdemucs). Storage: Cache Storage holds only the two models; OPFS, IndexedDB and localStorage are empty | **pass** |
| E12 | old work unchanged | suite green | **64 files, 660 tests pass** (slice 2 adds none), `tsc` and `eslint` clean. Under `src/lib/make`, the slice changes only `jobs.ts` and `make-client.ts`, and both changes came from slice 1's user-test fixes (`51e30b4`, L317), not from slice 2 | **pass** |
| E15 (agent part) | labels say listening aids, never "the lead" / "the pad" | — | Lanes are grouped under "Listening aids" and named Held / Struck / Centre / Wide / Low / Mid / High. Tips end "A guide for your ears, not a real track". The menu is headed "Listening aids", and A reads "Original held sounds", "Original wide sounds", "Original low band". **No label names "the lead" or "the pad".** Two claims in the tips are not true on this data: Low's tip says "Under 250 Hz, **without the bass** (it has its own part)", but on Tgheer 62 % of the "other" part is the bass stems (htdemucs). And the band edges are not where the words put them (below). Centre's tip says "often the lead and the chords", which is hedged; flagged for the tester | pass on names; **2 inaccurate tips** |

### E7 metric (so anyone scores it the same way)

- **Projection:** each exported aid part is least-squares fit by every truth source of the loop. Each
  active "other" stem (not drums, bass or vocals; RMS > −50 dBFS) is its own source, and drums, bass
  and vocals are summed. Each source goes through its own FIR of ±1 ms (BSS-Eval style).
  E_s(p) is the energy of stem s's fitted share of part p. The move is 10·log10(E_s(right part) /
  E_s(other part or parts)).
- **Stem class, measured on the stem, never by name:**
  - sustain: the median drop from each onset's peak to 200 ms later. Sustained ≤ 3 dB, struck ≥ 9 dB.
  - width: side / mid energy. Centre ≤ −10 dB, wide ≥ −3 dB.
  - band: ≥ 60 % of energy under 250 Hz, between 250 Hz and 2.5 kHz, or over 2.5 kHz.
- **Eligible:** only stems htdemucs keeps in "other" within 3 dB (`grade_slice2_inother.py`).
  Riesling's two bass synths (−13 to −14 dB in "other") and chardonnay1's SFX / BassFX are mostly
  elsewhere. Counting them too changes no verdict: Struck 0 / 32, Wide 6 / 30, Low 4 / 15.
- **Coverage:** the stems explain 66–97 % of the aid parts on Riesling and Chardonnay, but only
  15–60 % on Tgheer. There the app's "other" part is **62 % bass stems**, 25 % other stems and
  4 % drums.

## The tester's note: tgheer1, Make's Claps & snares row has a hit on every kick step

**It's the loop, not the reader.** The truth stems, median level 0–40 ms after each 16th over
16 bars:

| step in bar | 0 | 3 | 4 | 8 | 12 |
|---|---|---|---|---|---|
| Kick | −22.7 | — | −22.7 | −22.7 | −22.7 |
| Clap1 / Clap2 | — | — | −19.8 / −17.0 | — | −19.8 / −17.0 |
| Snare1 | −21.3 | — | — | −21.3 | — |
| ElecDrum2 | — | −20.3 | — | — | — |
| app's Claps & snares part | −20.5 | −31.7 | −15.1 | −21.0 | −15.3 |

Claps land on beats 2 and 4 and a snare on beats 1 and 3, so every kick has a clap or a snare on
it. The row reads 16 / 16 bars on steps 0, 4, 8 and 12, with velocity 0.47 / 0.98 / 0.49 / 0.95 (the
snare quieter than the claps, as in the truth). It reads 8 / 16 bars on step 3 (ElecDrum2, velocity
0.24); the truth has it in all 16. That is a small miss, not the reported problem. (This corrects
the 10 Dec spike grade's grouping table, which had claps and snare swapped between beats 1/3 and 2/4.)

## Biggest fixable problems, ranked

1. **Struck never wins (E7, 0 / 21).** HPSS with a 17-frame (≈ 200 ms) time median calls any
   pitched pluck or stab that rings past about 100 ms "held". Synth stabs are harmonic, so the
   percussive mask only catches the clicks. *Fix to try:* a shorter time median (5–7 frames) and
   a margin (Driedger 2014's HPR with a residual, folding the residual into Struck), or an
   envelope split (attack plus first ~120 ms after each onset → Struck, the tail → Held). Re-grade
   with `grade_slice2.py`.
2. **Drums under A drown every aid view (E8).** "Drums under both" is on by default on Melody and
   FX, so A with an aid picked correlates only 0.03–0.68 with that view, and 0.12–0.22 on High.
   This is the same pattern as slice 1's bass bed. *Fix:* when an aid view is picked, start the
   drums off (or duck them well under the part), then the owner listens.
3. **Band edges are not where the words say (E7 Low, E15).** Measured on sine tones through
   `bands3`: Low is −2.1 dB at 150 Hz, **−6 dB at 200 Hz, −12 dB at 250 Hz**. High is −12 dB at
   2.5 kHz and −6.7 dB at 3 kHz. The crossovers are about 200 Hz and 3 kHz, not 250 Hz and 2.5 kHz,
   so a 220 Hz synth note sits mostly in Mid. That is part of why Low is 1 / 10. *Fix:* put the
   filters' −6 dB point at the stated edges (single filtfilt, or a higher fc for the low-pass and a
   lower fc for the high-pass), or change the words to the real edges.
4. **Low's tip claims "without the bass".** On Tgheer, htdemucs leaves the bass stems in "other"
   (62 % of it), so Low and Held are mostly bass there. *Fix:* drop the claim ("Under 250 Hz: on
   some songs the bass ends up here too"). Or, if Bass has its own part, subtract nothing but say
   so honestly.
5. **Wide moves little on real stereo pads (E7, 5 / 19).** Plain mid / side splits a decorrelated
   pad evenly (side ≈ mid), so a typical wide synth is only about 0 dB more in Wide. Only stems with
   more side than mid pass. *Fix to try:* a per-bin panning / coherence mask (Avendano and Jot 2004):
   bins with low inter-channel coherence go to Wide, panned-coherent bins to Centre. Otherwise keep
   mid / side and reword Wide as "what differs between left and right".

The model's and htdemucs's own limits (not this slice's code): High had no eligible stem, because
htdemucs moves the bright SFX out of "other"; Tgheer's bass sits in "other". Both shape what any aid
can show.

## Guardrails

- No upload: 0 bytes.
- No audio stored.
- Suite: 660 / 660.
- No paid API: $0.
- Owner data: untouched.
- Repo: no audio or model files committed.

## Not checked

- E9, E13, E14.
- E15's tester half (how people read "Held / Struck").
- Listening by ear.
- E5 on a production build and on the streamed path.
- E8 for Bass and Drums, which were re-checked in slice 1.

## Reproduce

```
cd apps/07-six-am && pnpm exec next dev -p 3027      # or a second checkout if :3037 runs from the same folder
cd evals/drum-split; export PW=<playwright-core> USERDIR=<profile> PORT=3027
AIDS=1 node slice1_browser.mjs <loop> "" s2           # E5, E6, E10 + exports the aid parts
node slice2_make.mjs <loop>                            # E8 Melody / FX, Listen solos, words
SPIKE_DIR=~/sixam-spike python grade_slice2.py s2      # E7 -> ~/sixam-spike/out/slice2_s2.json
SPIKE_DIR=~/sixam-spike python grade_slice2_inother.py # which stems htdemucs keeps in "other"
```

Cost: $0. Time: about 1 h 40 min of wall time; `grade_slice2.py` takes about 4 min per loop.
