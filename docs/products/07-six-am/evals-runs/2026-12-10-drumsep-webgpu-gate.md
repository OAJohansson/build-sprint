# 07 Six AM Phase 8 gate: MDX23C DrumSep in the browser on WebGPU (2026-12-10)

Question (L304): does the MDX23C DrumSep model run in onnxruntime-web on WebGPU in Chrome on this Mac, fast and correct enough to split a 16-bar looped drums part in the background? This page has the method, the numbers and what could not be checked. It gives no verdict; a separate grader judges.

## What was built

- `apps/07-six-am/src/lib/lab/drumsep-dsp.ts`: the host-side chain the ONNX export leaves out, in JS. STFT n_fft 2048, hop 512, periodic Hann, center=True with reflect padding, top bin dropped (1024 bins × 256 frames per 130 560-sample chunk), input laid out `[1, 4, 1024, 256]` (L re, L im, R re, R im). iSTFT as `torch.istft` (window-squared normalisation, centre trim). Chunking as audio-separator 0.49.1's MDXC demix: chunk 130 560, step chunk/overlap, zero padding front and back, plain sum divided by the overlap. Left and right share one complex FFT forward, and each part's two channels share one inverse FFT. Also a small WAV reader and SI-SDR.
- `apps/07-six-am/src/lib/lab/drumsep.worker.ts`: loads the model (Cache Storage, like htdemucs), creates an onnxruntime-web 1.30 session on WebGPU (falls back to WASM and reports the error), runs every chunk and returns kick, snare, toms, hh, ride and crash as 12 Float32Arrays (6 parts × 2 channels). One WASM thread, no COOP/COEP (same as the htdemucs worker).
- `apps/07-six-am/src/app/dev/drumsep-spike/` (dev only, 404 in production): a page that splits a spike loop or a WAV you pick, shows the timings and SI-SDR, and plays each part. Query `?auto=1&model=fp32|fp16&ep=webgpu|wasm&overlap=1|2|4&loops=tgheer1,riesling1&cache=1` runs on its own and puts the results on `window.__drumsep`. `file/[...path]/route.ts` serves the models and WAV fixtures from `~/sixam-spike` (or `SPIKE_DIR`) in dev only. Path segments are whitelisted, so nothing is copied into the repo. `.gitignore` now also ignores `*.onnx` and `apps/07-six-am/public/models/drumsep/` as a guard.
- `apps/07-six-am/evals/drum-split/drumsep_fp16.py`: converts the model to fp16 by hand (onnxconverter-common is not in the venv, and no new downloads were allowed). Every float initializer and Constant becomes fp16, with a Cast after the input and before the output, so the I/O stays fp32 and the JS side is the same for both models.
- `apps/07-six-am/evals/drum-split/drumsep_reference.py`: the reference, using the same chain with torch STFT/iSTFT and the exported core on ORT CPU. It writes float32 WAVs to `~/sixam-spike/out/<loop>/A/mdx23c_ort[_fp16]/`.

## Model files and production hosting

| file | size | where |
|---|---|---|
| `mdx23c_drumsep_core.onnx` (fp32) | 437.7 MB | `~/sixam-spike/models/mdx/` (scratch, never committed) |
| `mdx23c_drumsep_core_fp16.onnx` | 218.9 MB | same |

For production, the file has to be fetched from a model host the way demucs-web fetches htdemucs from a Hugging Face repo. That means an owner-controlled HF repo (e.g. `huggingface.co/<owner>/sixam-drumsep-onnx/resolve/main/mdx23c_drumsep_core_fp16.onnx`), with CORS and range requests. It can't be shipped from Vercel `public/`, which is too big for a deploy. This needs the owner's account. The checkpoint's licence was not checked here; per L299 a non-commercial one would be fine for personal use.

## Method

- Input: the spike's htdemucs drums stems (pipeline A), `out/tgheer1/htdemucs_drums.wav` (32.5 s) and `out/riesling1/htdemucs_drums.wav` (30.7 s), both 16 bars, 44.1 kHz stereo float.
- Reference: `drumsep_reference.py fp32` (ORT 1.32 CPU, overlap 4). Sanity check: reference vs audio-separator's own output from the spike is kick 127 / snare 110-117 / toms 114-121 / hh 108-109 / ride 79-94 / crash 93-100 dB SI-SDR. The reference chain is the same as audio-separator's.
- Browser: Google Chrome (installed app, own profile in a scratch folder, `--enable-unsafe-webgpu`), driven over the DevTools protocol by a scratch script that opens the auto query and reads `window.__drumsep`. It ran headless (`--headless=new`) and once in a normal window to compare. Both got the real adapter: vendor apple, architecture metal-3. Dev server `pnpm -F 07-six-am dev` on port 3007 (launch config `07-six-am` already existed).
- SI-SDR: stereo, channels concatenated, browser part vs the reference part. Control: browser kick vs reference snare, which has to come out low (-34.5 to -36.5 dB every run). So the high scores are real and not an artefact of the measure.
- Peak memory: RSS of all this Chrome profile's processes (ps every 500 ms) and of its GPU process alone. `performance.memory` gives the JS heap of the page only. On Apple unified memory, Metal buffers may not all show up in RSS, so treat the GPU figure as a lower bound.

## Adapter limits (navigator.gpu, Chrome on this Mac)

| limit | adapter | ORT's device |
|---|---|---|
| maxBufferSize | 4 294 967 292 (4 GB) | same |
| maxStorageBufferBindingSize | 4 294 967 292 (4 GB) | same |
| maxComputeWorkgroupStorageSize | 32 768 | |
| shader-f16 | yes | yes (also subgroups, timestamp-query) |

The largest single weight is 29.5 MB fp32 (`decoder_blocks.0 ... tfc1.2.weight`, 640×1280×3×3), far under both limits.

## Results: load

| model | first load (fetch from dev server + create) | cached load (Cache Storage + create) |
|---|---|---|
| fp32, 438 MB | 1 121 + 675 = 1.8 s | 144-195 + 338-717 = 0.5-0.9 s |
| fp16, 219 MB | 283-441 + 255-853 = 0.7-1.1 s | 79-82 + 235-248 = 0.3 s |

"First load" was from localhost. A real download of 219-438 MB from a model host costs whatever the owner's connection costs (at 50 Mbit/s, about 35 s for fp16 or 70 s for fp32), once per browser.

## Results: speed per loop, WebGPU (warm, both loops; times scaled to 30 s of audio)

| model | overlap | chunks (32.5 s / 30.7 s) | ms per chunk (median; first) | network | JS STFT + iSTFT | **total per 30 s** |
|---|---|---|---|---|---|---|
| fp32 | 4 (audio-separator default) | 47 / 45 | 259-262; 262-392 | 11.7-12.3 s | 2.1-2.3 s | **13.3-13.7 s** |
| fp16 | 4 | 47 / 45 | 184; 184-323 | 8.3-8.7 s | 2.1-2.3 s | **10.0-10.2 s** |
| fp32 | 2 | 23 / 22 | 261 | 5.7-6.1 s | 1.0-1.2 s | 6.6-6.7 s |
| fp16 | 2 | 23 / 22 | 184 | 4.0-4.2 s | 1.0-1.2 s | 4.9-5.0 s |
| fp32 | 1 | 11 / 11 | 262 | 2.9 s | 0.5-0.6 s | 3.2-3.4 s |
| fp16 | 1 | 11 / 11 | 184 | 2.0 s | 0.5-0.6 s | 2.4-2.5 s |

- Headless and windowed Chrome agree: fp32 overlap 4 took 13.3-13.4 s headless and 13.5-13.7 s windowed per 30 s.
- First chunk after a load: 262-392 ms (shader compile), about one extra chunk's time.
- **WASM fallback** (fp32, one thread, overlap 1, riesling1): 10.5 s per chunk, **116 s per 30 s**, so about 8 min at overlap 4. The fallback works and gives the same numbers as WebGPU at the same overlap, but it is far too slow to use.
- For comparison: ORT CPU in Python (multi-threaded) took 20.8-22.4 s of network time per loop at overlap 4, and audio-separator on torch MPS took 5.4-5.7 s per loop.

## Results: correctness, browser vs ORT-CPU fp32 reference (overlap 4), SI-SDR dB

| model (browser) | loop | kick | snare | toms | hh | ride | crash |
|---|---|---|---|---|---|---|---|
| fp32 WebGPU | tgheer1 | 127.5 | 116.7 | 114.0 | 109.3 | 94.6 | 93.3 |
| fp32 WebGPU | riesling1 | 130.7 | 109.6 | 121.4 | 107.7 | 78.8 | 99.5 |
| fp16 WebGPU | tgheer1 | 58.7 | 52.5 | 46.7 | 48.3 | **27.2** | **29.0** |
| fp16 WebGPU | riesling1 | 60.7 | 47.5 | 47.5 | 47.2 | **29.5** | 40.6 |

- fp32 in the browser matches the reference to float precision on every part (> 78 dB). Repeat runs gave identical numbers.
- fp16 is above 30 dB on kick, snare, toms and hh (46.7-60.7 dB). Ride and crash are under 30 dB on three of four values. These loops have no ride or crash truth (see the spike page), so those two outputs are near-silent residue, and a small absolute error is a large relative one. Whether that is audible was not checked (no listening).
- For reference, ORT **CPU** running the fp16 graph vs fp32 scored 42-77 dB on tgheer1. The CPU EP probably upcasts some ops, so it is not a stand-in for WebGPU fp16.

**Fewer chunks (overlap 2 or 1) vs the overlap-4 reference.** This measures the model's dependence on chunk edges, not browser error. fp32 and fp16 score the same to within 0.2 dB here.

| overlap | loop | kick | snare | toms | hh | ride | crash |
|---|---|---|---|---|---|---|---|
| 2 | tgheer1 / riesling1 | 36.1 / 40.1 | 29.4 / 25.5 | 24.2 / 27.9 | 25.4 / 26.1 | 12.2 / 14.3 | 11.2 / 18.8 |
| 1 | tgheer1 / riesling1 | 32.3 / 32.4 | 22.0 / 18.6 | 15.7 / 20.7 | 19.1 / 19.1 | 6.6 / 8.5 | 5.4 / 12.3 |

Whether overlap 1-2 scores worse **against the truth** (the spike's SI-SDR, leak and onset F) was not measured. That decides whether the 2.5-5 s options are usable.

## Memory

| run | peak RSS, all Chrome processes | GPU process | page JS heap |
|---|---|---|---|
| fp32 overlap 4, 3 loops | 3.3 GB | 176-364 MB | 106-319 MB |
| fp16 overlap 4, 3 loops | 3.2 GB | 252 MB | 106-250 MB |
| fp16 overlap 1-2 | 2.4 GB | 230-239 MB | 106-307 MB |

All-process RSS includes the browser, the renderer, the worker holding the model bytes and Chrome's own overhead. It was not separated further. The worker's own heap is not visible (`performance.memory` returned nothing in the worker).

## What could not be checked or is weak

- **No preview tool in this session.** The installed Chrome was driven over the DevTools protocol instead of the in-app browser. It is the same Chrome and the same GPU, and the windowed run matched the headless timings.
- **The app was not under load.** Nothing else was running: no SoundCloud iframe, no htdemucs worker, no Tone.js playback. "In the background" while the Deck plays (GPU shared with htdemucs at the same time) is untested.
- **No listening.** The fp16 ride and crash errors and the overlap 1-2 trade-off are measured only.
- **No real download from a model host**, and no host exists yet (needs the owner's account). Cold-start numbers are from localhost.
- **Only fp32 and a hand fp16** were tried. Not tried: weights-only fp16 (fp16 storage, fp32 compute), `graphOptimizationLevel: "all"`, GPU-resident outputs (`preferredOutputLocation`), or batching chunks.
- **JS STFT/iSTFT costs about 2.2 s per 30 s at overlap 4** (about 20 % of the fp16 total), on the worker thread. Not optimised (radix-2 FFT in float64, no real-FFT packing beyond the channel pair).
- **Only 2 loops** (tgheer1, riesling1), both from htdemucs drums, and one Mac. No other GPU and no Safari or Firefox.
- The checkpoint's licence was not checked.
