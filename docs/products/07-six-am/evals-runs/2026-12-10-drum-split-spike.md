# 07 Six AM Phase 8 spike: drum sub-stems on real house multitracks (2026-12-10)

Question: can a drum-splitting model give a clear kick, clap/snare and hats from real electronic music? This page has the method, the numbers, the timings and what could not be done. It gives no verdict; a separate grader judges.

Scripts: `apps/07-six-am/evals/drum-split/` (run in order: `make_loops.py`, `run_htdemucs.py`, `run_timbrica.py`, `run_mdx23c.py`, `evaluate.py`, `summarize.py`, `make_clips.py`, `mdx23c_export.py`). Audio, models and the venv are in the scratch folder `/Users/ante/sixam-spike` (outside the repo, never committed). Raw metrics: `/Users/ante/sixam-spike/out/metrics.csv`.

## Method

**Data.** The owner's Cambridge-MT multitracks (read-only): Tgheer (118 bpm, measured from the kick stem since the Readme gives none), Riesling (_1 drums + _2 synths/SFX/vox, 125 bpm), Chardonnay Lektrix remix (125 bpm).

**Loops.** 16 bars each (Tgheer 32.5 s, others 30.7 s): 2 from Tgheer, 2 from Riesling, 1 from Chardonnay. The bar grid starts at the first kick. A section qualifies if kick, clap/snare and hats are each within 20 dB of their loudest bar in at least 14 of the 16 bars (the phrases have a one-bar drop every 16 bars). The best two non-overlapping sections are kept. Mix = plain sum of every stem of the song, with one gain per loop applied to the mix and to every truth so the mix peaks at -1 dBFS. Mono stems are copied to both channels.

| loop | start (s) | kick | clap/snare | hats | cymbals | perc | (group RMS, dBFS) |
|---|---|---|---|---|---|---|---|
| tgheer1 | 101.7 | -27.6 | -25.7 | -40.0 | none | -28.3 | |
| tgheer2 | 217.6 | -27.6 | -25.6 | -40.3 | none | -28.3 | |
| riesling1 | 92.2 | -23.3 | -33.7 | -37.8 | -40.0 | -27.1 | |
| riesling2 | 303.4 | -23.4 | -33.8 | -37.9 | -40.1 | -24.1 | |
| chardonnay1 | 203.0 | kick+snare -23.4 | (combined) | -32.3 | none | -37.2 | |

**Truth groups** (no listening; rules are in `make_loops.py`):
- kick: Kick stems.
- clap/snare: Clap*, Snare*, plus the Tgheer ElecDrum stems that measure snare-like: energy-weighted spectral centroid 700 Hz to 6 kHz and under 35 % of energy below 150 Hz. That put ElecDrum2 (centroid 1372 Hz) in clap/snare. ElecDrum1 (234 Hz) and ElecDrum3 (410 Hz) went to perc.
- hats: HiHat / Hat only. cymbals: Crash and ReverseCrash. perc: shakers, congas, Percussion01-15, Loop1-4, Fill, Timpani and Bell.
- Chardonnay's `01_KickSnare` is a single stem. A first attempt to split it by onset window and centroid mislabelled hits, so Chardonnay keeps one combined **kicksnare** truth (scored as est kick + est snare) and stays out of the kick and snare means. Its hats count in the hats means.
- Caveats: the Riesling perc group is loud and dense (congas, timpani, 10+ percussion stems; Loop1 and Percussion02/14 sit at 6-8 kHz, so they behave like hats). In Tgheer the shaker (-28 dB) is about 12 dB louder than the hat (-40 dB). A "hats" output therefore mostly holds shaker/percussion, and the strict hats score punishes that.

**Pipelines.**
- **A (realistic):** mix → htdemucs (python `demucs`, model `htdemucs`, shifts 0, overlap 0.25, the default 7.8 s segment; the same model as the app's ONNX) → drums stem → drum splitter.
- **U (upper bound):** the true drum sum (all drum-folder stems) → drum splitter. Caveat: U is not a strict upper bound for kick. The true drum sum keeps low percussion that htdemucs moves to bass/other (Tgheer ElecDrum1, Riesling timpani and congas), and both splitters put that into kick.
- htdemucs drums vs the true drum sum, SI-SDR: chardonnay1 10.2, riesling1 6.7, riesling2 6.3, tgheer1 7.0, tgheer2 7.2 dB.
- **Timbrica** (fp16 ONNX, onnxruntime CPU): kick, snare-r2, toms masks on a host STFT (n_fft 4096, hop 1024, 512-frame chunks), followed by either α-Wiener 2.0 over kick/snare/toms/rest ("wiener", as the model card describes) or the raw masks ("mask"). Rest = input − kick − snare − toms. Hats come from the rest in one of two ways: **hp** (4th-order zero-phase high-pass at 6 kHz) or **hpss** (librosa HPSS percussive, then the same high-pass). Wiener beat mask on kick and snare; hpss beat hp on strict hats in A (-8.4 vs -9.3 dB). Kept: **timbrica-wiener-hpss**.
- **MDX23C DrumSep** (aufr33/jarredou checkpoint via python-audio-separator 0.49.1, its default MDXC settings, MPS): kick, snare, toms, hh → hats, ride, crash.
- **bands** (no-model fallback on the same drum stem): kick = low-pass 120 Hz, snare = band-pass 150 Hz-4 kHz, hats = high-pass 6 kHz.

**Metrics** (stereo, channels concatenated, `evaluate.py`):
- **SI-SDR** in dB vs the truth group (higher is better).
- **leak** in dB: zero-lag least-squares projection of the output onto all truth groups (plus the non-drum part of the mix in A), then the energy of the other groups' parts relative to the target's part (lower is better; -20 means the other parts are 20 dB below the target). It works like an SIR.
- **onset F**: librosa onsets (onset_strength, delta 0.1) on the output vs on the truth, ±50 ms, greedy one-to-one. Measured for kick and clap/snare only.
- **hats_lenient**: the same hats output scored against hats + cymbals + perc. Its SI-SDR is strongly negative because a high-band output can't match the low percussion in that target. Read its leak column, which shows how much kick, clap and music gets into the "tops".

## Results: means

Kick and clap/snare: n = 4 loops (Tgheer ×2, Riesling ×2). Hats: n = 5. Chardonnay kick+snare combined: n = 1.

| pipeline | model | kick SI-SDR / leak / onset F | clap/snare SI-SDR / leak / onset F | hats SI-SDR / leak | hats_lenient leak | Chardonnay kick+snare SI-SDR / leak |
|---|---|---|---|---|---|---|
| A | Timbrica (wiener, hpss hats) | 11.5 / -25.7 / 0.80 | -0.1 / -12.3 / 0.43 | -8.4 / -4.5 | -19.0 | 9.7 / -16.5 |
| A | MDX23C DrumSep | **13.9** / -26.6 / **0.83** | **1.3** / -13.1 / **0.67** | **-3.9** / -4.5 | -15.3 | 12.4 / -22.8 |
| A | bands (no model) | 9.3 / -23.7 / 0.46 | -1.1 / -5.5 / 0.47 | -7.9 / -1.0 | -13.5 | 9.7 / -18.4 |
| U | Timbrica (wiener, hpss hats) | 8.9 / -22.0 / 0.76 | 1.4 / -15.2 / 0.44 | -8.8 / -3.3 | -23.7 | 11.0 / -16.4 |
| U | MDX23C DrumSep | 12.3 / -21.3 / 0.82 | 0.9 / -10.5 / 0.62 | -3.4 / -3.9 | -20.5 | 22.2 / -49.3 |
| U | bands (no model) | 8.5 / -19.8 / 0.48 | -3.4 / +1.3 / 0.53 | -7.9 / -0.3 | -16.1 | 14.9 / -21.9 |

Other Timbrica variants, A means: mask-hp kick 11.3 / -22.6 / 0.71, snare -0.6 / -10.1 / 0.47, hats -10.5; wiener-hp hats -9.3 / -2.8; mask-hpss hats -9.6.

## Results: per loop (A = htdemucs drums, U = true drum sum)

| loop | src | model | part | SI-SDR | leak | onset F |
|---|---|---|---|---|---|---|
| tgheer1 | A | Timbrica | kick | 8.4 | -24.6 | 0.81 |
| tgheer1 | A | Timbrica | clap/snare | 4.4 | -22.7 | 0.63 |
| tgheer1 | A | Timbrica | hats | -7.9 | -8.3 | |
| tgheer1 | A | MDX23C | kick | 12.3 | -26.7 | 0.72 |
| tgheer1 | A | MDX23C | clap/snare | 5.8 | -22.1 | 0.96 |
| tgheer1 | A | MDX23C | hats | -4.4 | -9.1 | |
| tgheer2 | A | Timbrica | kick | 8.3 | -23.4 | 0.80 |
| tgheer2 | A | Timbrica | clap/snare | 4.2 | -21.5 | 0.62 |
| tgheer2 | A | Timbrica | hats | -6.8 | -9.4 | |
| tgheer2 | A | MDX23C | kick | 11.9 | -25.7 | 0.72 |
| tgheer2 | A | MDX23C | clap/snare | 5.8 | -22.2 | 0.97 |
| tgheer2 | A | MDX23C | hats | -4.2 | -9.7 | |
| riesling1 | A | Timbrica | kick | 15.3 | -27.9 | 0.89 |
| riesling1 | A | Timbrica | clap/snare | -3.2 | -4.4 | 0.24 |
| riesling1 | A | Timbrica | hats | -12.2 | 0.0 | |
| riesling1 | A | MDX23C | kick | 16.0 | -27.6 | 0.98 |
| riesling1 | A | MDX23C | clap/snare | -1.2 | -6.3 | 0.46 |
| riesling1 | A | MDX23C | hats | -4.7 | -2.1 | |
| riesling2 | A | Timbrica | kick | 13.9 | -26.8 | 0.70 |
| riesling2 | A | Timbrica | clap/snare | -6.0 | -0.6 | 0.21 |
| riesling2 | A | Timbrica | hats | -10.9 | 1.3 | |
| riesling2 | A | MDX23C | kick | 15.2 | -26.5 | 0.91 |
| riesling2 | A | MDX23C | clap/snare | -5.1 | -1.5 | 0.27 |
| riesling2 | A | MDX23C | hats | -9.2 | 3.5 | |
| chardonnay1 | A | Timbrica | kick+snare | 9.7 | -16.5 | |
| chardonnay1 | A | Timbrica | hats | -4.3 | -6.0 | |
| chardonnay1 | A | MDX23C | kick+snare | 12.4 | -22.8 | |
| chardonnay1 | A | MDX23C | hats | 2.8 | -5.1 | |
| tgheer1 | U | Timbrica | kick / clap / hats | 3.6 / 5.5 / -8.3 | -18.0 / -24.9 / -6.1 | 0.79 / 0.65 |
| tgheer1 | U | MDX23C | kick / clap / hats | 8.7 / 6.0 / -4.6 | -16.8 / -21.8 / -7.9 | 0.69 / 0.93 |
| riesling1 | U | Timbrica | kick / clap / hats | 14.7 / -1.8 / -12.4 | -25.8 / -5.3 / 1.1 | 0.77 / 0.22 |
| riesling1 | U | MDX23C | kick / clap / hats | 16.6 / -3.4 / -3.8 | -26.6 / -0.3 / -2.5 | 0.96 / 0.36 |
| riesling2 | U | Timbrica | kick / clap / hats | 13.5 / -3.9 / -11.0 | -26.1 / -3.8 / 1.6 | 0.68 / 0.23 |
| riesling2 | U | MDX23C | kick / clap / hats | 15.3 / -4.9 / -8.0 | -25.3 / 0.8 / 2.9 | 0.92 / 0.28 |
| chardonnay1 | U | Timbrica | kick+snare / hats | 11.0 / -3.9 | -16.4 / -7.4 | |
| chardonnay1 | U | MDX23C | kick+snare / hats | 22.2 / 4.8 | -49.3 / -5.1 | |

Observations, without a verdict:
- Clap/snare splits by song. On Tgheer (claps at -26 dB, about as loud as the kick) both models land at SI-SDR 4-6 dB, and MDX23C's onset F is 0.96-0.97. On Riesling (snares at -34 dB, under dense percussion at -24 to -27 dB) both are negative, with onset F 0.21-0.46.
- Hats: the strict SI-SDR is negative for every method. The perc layers (shaker, percussion loops) are louder than the hi-hat and share its band.

## Speed (this Mac, Apple silicon)

| step | per loop (30.7-32.5 s) | notes |
|---|---|---|
| htdemucs (python, CPU) | 6.3 s | reference only; the app runs it in the browser |
| Timbrica, 3 nets (onnxruntime 1.32.0 CPU, fp16 graph) | 0.61-0.73 s | 3 chunks × 3 nets |
| Timbrica end to end (STFT + nets + Wiener + iSTFT, numpy/torch) | 0.73-0.86 s | |
| MDX23C via audio-separator (torch **MPS**) | 5.4-5.7 s | first run 14.8 s (warm-up) |
| MDX23C core, ONNX on ORT CPU | 0.76 s per 2.96 s chunk → ~8.4 s per 30 s without overlap | audio-separator's default overlap makes more chunks |

**Timbrica ops** (all three graphs are the same, opset 17): BatchNormalization, Conv, ConvTranspose, Relu, LeakyRelu, Concat, Cast, Transpose, Constant, Sigmoid, Pow. All of these are standard ops in the onnxruntime-web WebGPU (JSEP) op list as far as I know, and the model card says the models run on ORT-web webgpu and wasm with `graphOptimizationLevel: 'basic'`. **Not run in a browser in this spike.**

## MDX23C ONNX export (`mdx23c_export.py`, about 10 min of the 30 min cap)

- Checkpoint 437.7 MB, 109.4 M params, fp32 (fp16 would be about 219 MB). Config: n_fft 2048, hop 512, dim_f 1024, dim_t 256, chunk 130 560 samples (2.96 s), InstanceNorm, GELU.
- Exported the network **without STFT/iSTFT** (`torch.onnx.export`, opset 17, the TorchScript exporter). Input: spectrogram `[1, 4, 1024, 256]` (real and imag × 2 channels). Output: `[1, 6, 4, 1024, 256]`. Export took 2.3 s. ORT CPU output vs torch: max abs diff 1.3e-5.
- Ops: Conv 74, InstanceNormalization 98, Erf 99 (GELU), MatMul 44, ConvTranspose 5, plus Add, Mul, Div, Reshape, Transpose, Concat and Constant. No STFT, ConstantOfShape or loop ops. Not tested on the ORT-web WebGPU EP, not converted to fp16, and the host-side STFT (n_fft 2048, top bin dropped) is not written in JS.
- The .onnx is in `/Users/ante/sixam-spike/models/mdx/mdx23c_drumsep_core.onnx` (scratch only).

## Listening clips (2 bars, bars 5-6, Pipeline A, each peak-normalised to -1 dBFS, 16-bit WAV)

`/Users/ante/sixam-spike/clips/tgheer1/` and `/Users/ante/sixam-spike/clips/riesling1/`, each containing:
`00_mix`, `01_htdemucs_drums`, `10_true_kick`, `11_true_clapsnare`, `12_true_hats`, `13_true_perc`, `20_timbrica_kick`, `21_timbrica_clapsnare`, `22_timbrica_hats_hpss`, `23_timbrica_hats_hp`, `24_timbrica_rest`, `30_mdx23c_kick`, `31_mdx23c_snare`, `32_mdx23c_hh`, `33_mdx23c_crash`, `34_mdx23c_ride`, `35_mdx23c_toms` (`.wav`).

Because each clip is normalised on its own, loudness differences between clips mean nothing.

## What could not be done or is weak

- **No listening.** All group rules and numbers come from measurement only. The ElecDrum classification and the hats-vs-perc boundary are measured, not heard.
- **Chardonnay kick and snare could not be separated as truth** (one combined stem), so it adds only a kick+snare and a hats data point.
- **Onset F uses one generic detector** (librosa, delta 0.1) on both the truth and the output. It drops quiet ghost hits in the truth and was not tuned per part. Same detector for every model, so the comparison is fair, but the absolute values are rough.
- **Leak uses a zero-lag projection.** BSS-Eval uses 512-tap filters, so smeared or phase-shifted leakage is under-counted.
- **U is not a clean upper bound for kick** (see Pipelines).
- **MDX23C ran on MPS** through audio-separator; Timbrica ran on CPU. The ORT CPU timing of the MDX23C core is given for comparison.
- **ffmpeg is not installed**: audio-separator's ffmpeg check was skipped in code and output written with soundfile (WAV only), which has no effect on the audio.
- **Not tried:** Timbrica in onnxruntime-web/node, an MDX23C fp16 or WebGPU run, and MDX23C's hh on its own with an HPSS clean-up.
