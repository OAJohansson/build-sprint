# 07 Six AM Phase 8: drum-split spike, independent grade (2026-12-10)

Grader: `data-evals` (did not build the spike). Input: the spike's existing outputs in
`/Users/ante/sixam-spike/out` (5 loops, 3 songs), the raw Cambridge-MT stems (read-only), the
spike write-up `2026-12-10-drum-split-spike.md` (treated as claims). No model was re-run, nothing
downloaded, no paid API. Scripts: `apps/07-six-am/evals/drum-split/grade_drumsplit.py` (scores) and
`grade_summary.py` (tables and bars). Raw rows: `/Users/ante/sixam-spike/out/grade.csv` (scratch).

**Question:** after the app's htdemucs drums split (pipeline A), can a browser-feasible model give a
kick, a clap/snare and a hats/top part a beginner can hear clearly alone and tap in by ear?

## Verdict in one paragraph

**MDX23C DrumSep is the only candidate that passes the kick and clap bars anywhere.** It passes
kick on both Riesling loops, clap on both Tgheer loops and gives Chardonnay's combined kick+snare
at onset F 0.89. Timbrica passes **no** kick or clap bar. Its kick lets audible extra hits through
(precision 0.56–0.84), and its Tgheer clap reaches only F 0.63, against MDX23C's 0.96. For the top
part, the models and the band filter all serve **"hats & shakers / tops", never "hi-hat only"**
(hi-hat-only fails everywhere). Timbrica passes the top bar on 3 of 5 loops and MDX23C on 2 of 5.
On Tgheer, MDX23C's top has far fewer leaked kick/clap hits (contrast 31 dB against 8 dB). One
failure is shared by every method: Riesling's clap/snare. Its snares sit at -34 dB under 16th-note
congas, timpani and percussion loops at -25 to -28 dB, and every output holds 3–8× more onsets
than real snare hits, most of them within 15 dB of the snare's own level. n = 5 loops from 3
songs. This is evidence of direction, not a rate.

## 1. Truth: rebuilt and checked

- Rebuilt every loop from the raw stems. `loops.json` rounds `start_s` to 1 ms, so the exact start
  is recovered by matching the spike's kick truth (offsets −19, −10, +2, +2, +6 samples). The
  rebuilt mix then equals the spike's `mix.wav` to 3e-8 on all 5 loops. The spike's own scores
  used its own (correctly aligned) files, so the rounding did not affect them. All outputs are at
  lag 0 against the truth.
- **Grouping (per stem, measured, with 16th-note positions from onsets):**

| song | group | stems | level in loop (dBFS RMS) | where they hit |
|---|---|---|---|---|
| Tgheer | kick | Kick | −27.6 | every beat |
| Tgheer | clap/snare | Clap1, Clap2, Snare1 (+Snare3 in loop 2), **ElecDrum2** | −25.7 | Clap1 and Clap2 on 16ths 0 and 8, Snare1 on 4 and 12 (so every clap/snare hit is on a kick beat); ElecDrum2 on 7 and 15 |
| Tgheer | perc (low) | **ElecDrum1, ElecDrum3** | −28.7 (ElecDrum1 −30.4) | ElecDrum1 once per bar (16th 13), centroid 230 Hz; ElecDrum3 on 12–14, a tom-like fill |
| Tgheer | hi-hat / shaker | Hat / Shaker | **−40.0 / −39.0** | hat on 3, 4, 10, 11 and 14; shaker 8ths, half the bars |
| Riesling | clap/snare | Snare1–3 | −33.7 | beats 2 and 4 (on kick beats) |
| Riesling | hi-hat / shaker | HiHat / Shakers | −37.8 / −45.5 | hi-hat = off-beat open hat (2, 6, 10, 14); shakers 16ths |
| Riesling | bright perc (≥ 40 % above 6 kHz) | Loop1, Percussion02, Fill (+Percussion14 in loop 2, −32 dB, 8ths) | −34.5 / −30.3 | 16ths |
| Riesling | low perc | Congas, Timpani, Loop2, Percussion03/04/05/09–13, Bell | −28.0 / −25.4 | 16ths |
| Chardonnay | kick+snare | 01_KickSnare (one stem) | −23.4 | – |
| Chardonnay | hi-hat / shaker | HiHat / **03_Percussion** (82 % above 6 kHz, centroid 9 kHz) | −32.3 / −37.2 | – |

- **The grouping is sane, with one wrong claim and one judgement call.**
  - **Wrong claim in the spike write-up:** "In Tgheer the shaker (−28 dB) is about 12 dB louder
    than the hat." The shaker is −39 dB, level with the hat (−40). The −28 dB "perc" group is
    ElecDrum1 and ElecDrum3, low tom-like hits. So Tgheer's strict-hats score is not low because of
    a loud shaker.
  - **ElecDrum2 into clap/snare:** sane. It is mid-band (1372 Hz, confirmed) and hits short
    off-beat pickups.
  - **ElecDrum1 (judgement):** a 230 Hz hit once per bar. Both models put it into **kick** at an
    audible level (MDX23C: 17 extra kick onsets within 15 dB of the kick's level, one per bar).
    Whether a beginner hears it as "part of the kick" or "a tom" is the owner's ear; this grade
    counts it as leak.
  - **Riesling snares:** correctly grouped. They are genuinely quiet under the percussion bed.
    Riesling's iconic "hat" is the off-beat open HiHat. Its 16th shimmer comes mostly from
    Loop1/Percussion02/Percussion14, which are louder than the Shakers stem.
  - **Caveat on clap onsets:** every clap/snare hit in both songs coincides with a kick beat, so
    kick bleed in the clap output does not show up as false onsets. Leak has to catch it, which is
    why each bar pairs onset F with leak.

## 2. Metrics (one per bar column, reproducible)

- **F**: onset F-score, ±30 ms. It uses the spike's librosa detector (hop 256, delta 0.1) on the
  estimate and on the target truth (for multi-stem targets, the summed truth), matched greedily
  one-to-one. Also reported: P and R, and **Faud**, which counts only estimate onsets within 15 dB
  of the estimate's median level at the target's hits (a hit 15+ dB down is not heard as a hit).
- **leak** (lagged): the estimate is least-squares fit by every truth group (+ the non-drum part
  in A), each through its own 441-tap FIR (lags ±5 ms, BSS-Eval-style). Leak is the energy of the
  other groups' parts over the target's part, in dB. A synthetic check (target delayed 100
  samples + another group at −20 dB, delayed −50 samples) gives −20.0 dB; zero-lag gives 0.0 dB.
- **leak0**: the spike's zero-lag version, kept for comparison. **It under-counts by 2–12 dB**
  (e.g. Timbrica Tgheer top −19.5 zero-lag against −7.9 lagged; kick and clap by 2–8 dB). The
  spike's leak column was too kind.
- **SI-SDR**: reported only. My numbers reproduce the spike's to 0.1 dB, and at ±30 ms my onset F
  matches its ±50 ms values to within 0.01.
- **contrast**: median estimate level at target hits minus at other drum groups' hits more than
  50 ms from any target hit, in dB.

## 3. Proposed bars for the Phase 8 evals (pipeline A, per loop)

Bars were written before the full run; they were not tuned to the results.

| part | bar | why |
|---|---|---|
| kick | **F ≥ 0.90 and leak ≤ −15 dB** | four-on-the-floor; one missed or doubled beat in ten is already confusing when tapping along |
| clap/snare | **F ≥ 0.80 and leak ≤ −10 dB** | sparser, and F is blind to kick bleed (same beats), so leak has to hold it |
| top (**hats & shakers**, what Make's hats row holds) | **F ≥ 0.70 and leak ≤ −6 dB** | dense 8ths/16ths; the target only needs to dominate what is heard |
| hi-hat only | reported, no bar | no method separates hat from shaker or bright percussion; not reachable |

SI-SDR is not a bar: phase smear barely matters to the ear, and the spike's SI-SDR ranking
disagrees with onset F (Tgheer kick: MDX23C wins SDR, Timbrica wins raw F). Recommended for
`evals.md`: use **Faud** in place of F once the owner agrees, because raw F counts inaudible
onsets 30–45 dB down (MDX23C's Tgheer kick has 50 of them, median −37.5 dB). Both are shown
below; the verdicts use raw F.

## 4. Results (pipeline A = mix → htdemucs drums → splitter)

Cells: **F (Faud) / leak dB / SI-SDR dB**, then PASS or fail on the bar.

**Kick** (Chardonnay has only kick+snare, so it is reported but not under the bar)

| loop | Timbrica | MDX23C | bands |
|---|---|---|---|
| tgheer1 | 0.81 (0.82) / −19.8 / 8.4 fail | 0.72 (0.88) / −21.6 / 12.3 fail | 0.47 / −12.7 / 8.6 fail |
| tgheer2 | 0.79 (0.79) / −18.4 / 8.3 fail | 0.72 (0.91) / −20.7 / 11.9 fail | 0.46 / −12.1 / 8.2 fail |
| riesling1 | 0.89 (0.88) / −24.6 / 15.3 fail | **0.98 / −25.1 / 16.0 PASS** | 0.43 / −22.2 / 10.9 fail |
| riesling2 | 0.70 (0.79) / −23.1 / 13.9 fail | **0.91 / −23.8 / 15.2 PASS** | 0.49 / −15.7 / 9.4 fail |
| chardonnay1 (kick+snare) | 0.60 / −15.0 / 9.7 | 0.89 / −21.6 / 12.4 | 0.57 / −15.4 / 9.7 |
| **pass** | **0/4** | **2/4** (Tgheer fails on ElecDrum1's once-a-bar hit; Faud 0.88/0.91) | **0/4** |

**Clap/snare**

| loop | Timbrica | MDX23C | bands |
|---|---|---|---|
| tgheer1 | 0.63 (0.77) / −12.5 / 4.4 fail | **0.96 (0.90) / −16.8 / 5.8 PASS** | 0.67 / −9.7 / 4.3 fail |
| tgheer2 | 0.62 (0.76) / −12.4 / 4.2 fail | **0.97 (0.92) / −16.8 / 5.8 PASS** | 0.71 / −10.8 / 4.8 fail |
| riesling1 | 0.24 / −1.9 / −3.2 fail | 0.46 (0.55) / −4.4 / −1.2 fail | 0.29 / +1.7 / −4.3 fail |
| riesling2 | 0.21 / +1.6 / −6.0 fail | 0.27 / +0.3 / −5.1 fail | 0.22 / +7.1 / −9.1 fail |
| **pass** | **0/4** | **2/4** (one song) | **0/4** |

**Top, scored two ways.** Hats & shakers carries the bar; hi-hat only is reported.

| loop | Timbrica (HPSS+HP on rest), H&S / hi-hat | MDX23C hh, H&S / hi-hat | bands HP 6 kHz, H&S / hi-hat |
|---|---|---|---|
| tgheer1 | **0.78 / −7.9 PASS** / 0.74, +2.1 | **0.78 / −6.4 PASS** / 0.72, −0.1 | 0.77 / +1.5 fail / 0.74, +7.1 |
| tgheer2 | **0.77 / −7.5 PASS** / 0.74, +0.8 | 0.73 / −6.0 fail (by 0.0) / 0.67, −1.0 | 0.74 / +1.9 fail / 0.72, +6.9 |
| riesling1 | 0.77 / +4.2 fail / 0.44, +5.2 | 0.96 / +1.9 fail / 0.41, +3.0 | 0.95 / +4.2 fail / 0.42, +5.3 |
| riesling2 | 0.76 / +5.9 fail / 0.51, +6.6 | 0.86 / +5.6 fail / 0.46, +6.3 | 0.84 / +7.8 fail / 0.48, +8.8 |
| chardonnay1 | **0.82 / −9.8 PASS** / 0.52, −4.3 | **0.84 / −11.6 PASS** / 0.52, −4.0 | **0.82 / −7.8 PASS** / 0.51, −1.7 |
| **pass (H&S)** | **3/5** | **2/5** | **1/5** |
| hi-hat only | fails everywhere (F ≤ 0.80, leak ≥ −4.3) | fails everywhere | fails everywhere |

- **Which definition each method serves:** all three serve "hats & shakers / tops". None isolates
  the hi-hat. Hi-hat-only precision is 0.26–0.66: the shaker and percussion hits are in the output.
- **Riesling tops fail** because the bright percussion loops (Loop1, Percussion02/14, louder than
  the hat) land in every top output. Scored as "all bright tops" (hats + shakers + bright perc),
  MDX23C riesling1 reaches F 0.98, leak −8.3 dB (would pass); riesling2 F 0.79, −5.6 dB (just
  fails); Timbrica 0.86/−4.9 and 0.81/−10.2. Whether a beginner calls those loops "the hats" is
  the owner's ear.
- **Contrast** (how far below the real hits the leaked hits sit): on Tgheer, MDX23C's hh is at
  31–32 dB against Timbrica's 8–10 dB. Timbrica's top has kick and clap ticks a listener will
  hear. The bars do not capture this, so it is flagged for the owner's listen.
- Other variants (not better): Timbrica plain HP on the rest is within ±0.1 F of HPSS and passes the same 3 loops. MDX23C
  hh+ride scores the same as hh. The U pipeline (true drum sum in place of htdemucs) gives the
  same pass pattern, except that Timbrica clap Faud on Tgheer reaches 0.81. So htdemucs is not
  the bottleneck for clap; the splitter is.

## 5. Browser feasibility (checked, not run in a browser)

- **Op support:** checked against the app's installed onnxruntime-web **1.30.0**
  (`node_modules/onnxruntime-web/docs/webgpu-operators.md`).
  - **Timbrica:** all 11 op types (BatchNormalization, Conv, ConvTranspose, Relu, LeakyRelu,
    Concat, Cast, Transpose, Constant, Sigmoid, Pow; opset 17) are listed for WebGPU; Constant is
    folded at load. fp16 compute needs the `shader-f16` WebGPU feature (assumed on Chrome/Apple
    silicon, not checked here). Largest activation 16.8 MB, largest weight 6.6 MB. **Claim
    confirmed.**
  - **MDX23C core:** Conv, ConvTranspose, InstanceNormalization, Erf, MatMul, Add, Mul, Div,
    Transpose, Concat, Reshape and Constant are all listed. Reshape is marked "no GPU kernel",
    which is normal for a shape-only op and is not a blocker. Size **437.7 MB fp32** (≈219 MB if
    converted to fp16, untested). Largest weight 29.5 MB and largest activation 67 MB, both under
    WebGPU's default 128 MB storage-buffer binding. **Op claim confirmed.** Still untested:
    loading it in ORT-web, fp16 accuracy, and the host STFT (n_fft 2048) in JS.
- **Time per 30 s on Apple silicon WebGPU (estimate):**
  - FLOPs counted with `torch.utils.flop_counter` and ONNX shapes: htdemucs 254 GFLOP per 7.8 s
    window; Timbrica 24.9 GFLOP per net per 11.9 s chunk (3 nets × 3 chunks = **0.22 TFLOP per
    30 s**); MDX23C 576 GFLOP per 2.96 s chunk (11 chunks = **6.3 TFLOP per 30 s without
    overlap**, ~25 TFLOP with audio-separator's overlap 4).
  - Anchor: this app's own measurement, htdemucs model time **375 ms per window in ORT-web
    1.30 WebGPU on the owner's M5 Pro** (`2026-10-26-lab-spike.md`), ≈ 0.68 TFLOP/s effective.
    Assumption: the same efficiency for both models (Conv and ConvTranspose are marked "need perf
    optimization" in ORT's list, and MDX23C's 98 InstanceNorm plus 99 Erf may run slower).
  - **Timbrica ≈ 0.3 s of nets plus ~1 s host STFT/iSTFT ≈ 1–2 s per 30 s** on the M5 Pro. Live is
    feasible (≈ 0.1 s extra per 7.8 s window), though 512-frame chunks need padding for short
    windows.
  - **MDX23C ≈ 9 s per 30 s without overlap, ≈ 35–40 s with overlap 4**, on the M5 Pro. A 5-min
    owned song takes ≈ 1.5–6 min in the background. Assume 3–5× slower on a base M1/M2. That is
    too heavy to run live next to htdemucs (≈ 0.85 s per 3 s hop on top of ~0.7 s), but fine as a
    one-off "split this loop" (≈ 9 s for a 16-bar loop) and for owned files.
  - Cross-check: the spike's MDX23C core on ORT **CPU** took 0.76 s per chunk (≈ 8.4 s per 30 s),
    the same order as the estimate. Download: Timbrica 59 MB; MDX23C 438 MB (or 219 MB in fp16),
    once, then cached.

## 6. Recommendation

Build on **MDX23C DrumSep** for the drum split, run **once per looped section (≈ 9 s on the M5
Pro) and in the background for owned songs**. Label its `hh` output **"Hats & shakers"**, not
"Hi-hat". Do not build on Timbrica for kick/clap: it is fast enough to run live but fails every
kick and clap bar here, and a beginner tapping a kick with audible extra hits learns the wrong
pattern. A Timbrica-live plus MDX23C-on-demand combo adds a second model for no measured gain. Keep
band filters only as the "rough" fallback if MDX23C fails to load or run on WebGPU.

**Next gate before UI:** run the MDX23C core in ORT-web WebGPU on the owner's Mac (load, fp16 or
fp32, time per 30 s, output matching the Python run to < 1e-3). Time box half a day; fall back to
Timbrica plus bands, labelled rough. The owner's ear at review should judge: Riesling's snare
(failed by every method), whether the Tgheer ElecDrum1 hit in the kick bothers him, and whether
Riesling's bright percussion loops count as "hats".

## Not checked

- **Listening:** none. All of the above is measurement.
- **Browser runs:** no browser run of either model. Timings are FLOP-scaled from the app's
  htdemucs measurement.
- **Sample size:** n = 5 loops from 3 songs, all electronic and from two producers' styles. A
  pass on 2 loops from one song is a single data point about that song.
- **Owner-only checks:** not read or used.
