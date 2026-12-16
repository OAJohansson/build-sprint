# Six AM phase 8 research: hearing every layer alone (drum sub-stems, melody/FX split, browser limits)

Researched 2026-12-10. Web search and page reads only. No paid APIs were called and no models were run. Evidence labels: **strong** means a primary source with numbers, **moderate** means a primary source without numbers or a credible secondary source, **weak** means inference or a single unverified mirror.

## 1. Drum sub-stems

All drum splitters take a **drums stem** as input. Six AM already gets one from htdemucs, so this is a second pass on that stem.

| Model | Stems | Quality (SDR dB, MVSEP val set; higher is better) | Size / arch | Licence | Weights public? | ONNX / browser |
|---|---|---|---|---|---|---|
| inagoy DrumSep | kick, snare, toms, cymbals | 14.1 / 8.4 / 5.7 / 5.6 (old table); 10.5 / 6.1 / 4.7 / 5.0 (new 150-track set) | HDemucs (~80 MB class, not verified) | MIT repo | yes (GitHub) | none found; same family as htdemucs, so export is likely feasible |
| aufr33/jarredou MDX23C DrumSep | kick, snare, toms, hh, ride, crash | 18.3 / 13.6 / 13.3 / hh 6.7 / ride 5.4 / crash 7.6 (old table); kick 14.5, snare 9.8 on the new set | MDX23C (TFC-TDF); size not found | not formally stated; mirrors list CC-BY-NC-SA or MIT. Treat as non-commercial, which is fine for Six AM | yes (`MDX23C-DrumSep-aufr33-jarredou.ckpt` via audio-separator / UVR mirrors) | Intel OpenVINO IR with the STFT cut out exists, so the graph exports. No ONNX-web build found |
| MVSEP SCNet XL 4/5/6, Mel-RoFormer 4/6, BS-RoFormer 5/10 | up to 10 | best: Mel-RoFormer 4-stem kick 22.2, snare 17.1, toms 15.9, cymbals 11.9; 6-stem hh 8.8, ride 7.0, crash 8.8 | SCNet / RoFormer | MVSEP's own | **no public weights found** (hosted MVSEP service only) | n/a |
| LarsNet (polimi-ispl) | kick, snare, toms, hihat, cymbals | paper says it beats NMF baselines; trained on StemGMD (synthesised acoustic kits) | 5 U-Nets, 562 MB checkpoint download, "faster than real time" | weights CC BY-NC 4.0 | yes | none official |
| **Timbrica drum-part separator** (2026, LarsNet-style) | kick, snare, toms; hats and cymbals are the residual | snare SI-SDR 7.7 dB on an unseen real kit | **3 × 19.7 MB fp16 ONNX** | CC BY-NC-SA 4.0 | yes (HF) | **already runs in onnxruntime-web (WebGPU or WASM)**; input is the magnitude STFT [1,2,2048,512] (n_fft 4096, hop 1024, ~11.9 s chunks) and the output is a mask |

Evidence: **strong** for the MVSEP numbers (their own benchmark, so not independent) and for the Timbrica card. **Moderate** for the MDX23C licence and availability. **Not verified:** the MDX23C file size; whether any public weights exist for MVSEP's Mel-RoFormer or SCNet drum models.

**Big caveat for house music (weak, inference):** every drum model above was trained on **acoustic kits** (StemGMD, GMD rendered with GM soundfonts, MVSEP's own sets). House drums are 808/909 samples. No model has a **clap** or **shaker/percussion** class: claps will land in snare, and shakers in hh or cymbals. Hi-hat and cymbal SDR is weak everywhere (5–9 dB). Expect kick to be good and snare/clap usable, with hats and percussion only rough.

**WebGPU cost for 30 s:** the Timbrica nets are tiny (~20 MB each, 3 passes × 3 chunks). Likely a few seconds on Apple silicon (weak, no published timing). An MDX23C export would probably be in the RoFormer weight class (see §4), so roughly 10–40 s per 30 s (weak).

Sources: https://mvsep.com/algorithms/29 · https://github.com/polimi-ispl/larsnet · https://arxiv.org/abs/2312.09663 · https://huggingface.co/Faridzar/timbrica-drum-separator · https://pypi.org/project/mdxnet-infer/ · https://huggingface.co/Intel/drumsep_mdx23c_jarredou_openvino · https://github.com/inagoy/drumsep · https://huggingface.co/Politrees/UVR_resources

## 2. Melody and FX split ("other" into chords, lead, pads, FX)

- **htdemucs_6s** (adds guitar and piano): a WebGPU ONNX build exists (kramp/htdemucs-6s-webgpu-onnx, MIT, one op patched for ORT WebGPU). Demucs's own README calls the piano stem weak, with bleeding and artifacts. House "chords" are usually synths, not piano, so this is of little use. Evidence: moderate.
- **BS-RoFormer SW** (vocals, drums, bass, guitar, piano, other): ~700 MB, CC-BY-NC-SA, original repo deleted, mirrors only. The **unblend** project ships browser ONNX fp32/fp16 graphs for it. Better quality than 6s, but still no synth/pad/lead class. Evidence: moderate.
- **MVSEP Synth model** (synth vs other) and the 53-stem "Mega" model: hosted only, no public weights, no published synth score worth trusting. Evidence: moderate.
- **Query or text separation:** Banquet (query-bandit, 24.9 M params, MoisesDB; weights and licence not confirmed); **Meta SAM Audio** (Dec 2025, flow-matching DiT on DAC-VAE latents, small/base/large where large is 3B; SAM License; text prompt returns target and residual; subjective "music" score 4.2/5, but the paper admits text-prompted instrument separation lags Demucs-type models). A community GGUF exists. Far too heavy for a browser; Mac local via Python/MPS might work for full songs, but this is not verified. MuS3D "stem discovery" (Sep 2026 preprint): no code. Evidence: moderate.
- **"Synth lead vs pad" or "FX in music":** **nothing found.** No public model separates lead from pad, or risers and sweeps from the rest. Evidence for absence: moderate (search coverage, not proof).

Sources: https://huggingface.co/kramp/htdemucs-6s-webgpu-onnx · https://huggingface.co/Ryan5453/unblend · https://huggingface.co/studio409/BSRoformer-SW-6Stem-GGUF · https://github.com/facebookresearch/sam-audio · https://arxiv.org/abs/2512.18099 · https://arxiv.org/abs/2406.18747 · https://arxiv.org/abs/2609.30912 · https://mvsep.com/algorithms

## 3. Fallbacks without a new model

- **HPSS (median filtering, FitzGerald DAFx 2010; Driedger 2014 margins):** standard, cheap and real-time-able. On "other" it splits sustained pads and chords from plucks, stabs and transients. Risers are sustained, so they go with pads; impacts are transient. Evidence that the algorithm works: strong (paper, librosa). Evidence that it helps a learner hear parts: weak (no listener study found).
- **Band filters (low/mid/high, or a sweepable band):** this is what ear-transcription tools ship. Transcribe!'s help calls Stereo Mix (centre/side) its most valuable isolation tool, with a 5-band EQ filter next. Practice-based evidence: moderate.
- **Mid/side:** centre removal or extraction is standard (Audacity, iZotope RX Center Extract, Transcribe!). In house mixes pads and FX are often wide and leads or stabs often centred, but that is convention only. Evidence: moderate for the tool, weak for the genre claim.
- **NMF:** classic for drums with few components; noisy on dense synth mixes. Needs tuning per track. Evidence: weak for this use.
- These fallbacks combine well: htdemucs "other" → HPSS → M/S → band, giving roughly 2×2×3 auditionable views in pure DSP (Web Audio or a worklet), with no download.

Sources: https://dafx.de/paper-archive/details/DsmIVcydPX66AuaqEmKyTQ · https://www.audiolabs-erlangen.com/resources/aps-w23/papers/2010_FitzGerald_HarmonicPercussiveSep_DAFx.pdf · https://manual.audacityteam.org/man/vocal_reduction_and_isolation.html · https://s3.amazonaws.com/izotopedownloads/docs/rx8/en/center-extract/index.html

## 4. Browser limits (onnxruntime-web WebGPU, Chrome on Apple silicon)

- A **464 MB fp16 Mel-RoFormer runs in ORT-web WebGPU on Metal**: 3.0 s per 8 s segment on an M4 Max (2.4 s for the fp32 graph, 9 s on CPU). The custom roformer.js engine is about 1.6 s. Scaled to a 30 s loop that is roughly 12–20 s on a high-end chip; on a base M-series chip, assume 2–4× slower. Evidence: strong for the M4 Max number, weak for the scaling.
- Limits: a protobuf file is 2 GB max (use external data above that); ORT-web is documented to about 4 GB; the wasm32 heap is 4 GB max; ORT now splits inputs larger than maxStorageBufferBindingSize. The actual `maxBufferSize` on the owner's Mac must be read from `adapter.limits`; no published Mac value was found. fp16 graphs are common (fp16 weights with fp32 compute avoids accuracy issues). Evidence: moderate.
- Export gotchas: strip STFT/iSTFT into host JS (done by Timbrica, silverdaw BS-RoFormer, OpenVINO MDX23C, audiojs); some ops fail on the WebGPU EP (htdemucs_6s ConstantOfShape; other htdemucs exports fail to load according to monteslu). Evidence: strong (several model cards).
- Public demos of in-browser multi-stem separation: demucs-web, demucs-rs, the Microsoft WebNN stem-separator, unblend (htdemucs_6s and bs_roformer_sw in browser), timbrica.com (drum parts in browser).

Sources: https://huggingface.co/audiojs/mel-roformer · https://onnxruntime.ai/docs/tutorials/web/large-models.html · https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html · https://huggingface.co/silverdaw/bs-roformer-rhythm-onnx · https://huggingface.co/monteslu/htdemucs-ft-webgpu · https://github.com/timcsy/demucs-web · https://github.com/nikhilunni/demucs-rs · https://microsoft.github.io/webnn-developer-preview/demos/stem-separator/

## Could not verify

- MDX23C DrumSep checkpoint size and ONNX-web compatibility.
- Any public weights for MVSEP's SCNet or RoFormer drum models.
- Inference timings for Timbrica or LarsNet in a browser.
- unblend's browser speed.
- How SAM Audio sounds on house synths.
- How any drum model handles 808/909, claps or shakers.
- The Banquet licence.

## Ranked recommendation

**Drums**
1. **Spike Timbrica fp16 ONNX** on the htdemucs drums stem. It is the only drum model already proven in onnxruntime-web; it is ~60 MB total and gives kick, snare/clap and toms, with hats/cymbals/percussion as the residual. Run HPSS or a high-pass on that residual to separate hats (bright transients) from longer cymbals. **Time box: half a day.** Pass test: on 3 owner house loops, can the owner hear the kick and the clap alone and tell the hat pattern from the residual?
2. If the hats or clap are too muddy, **export MDX23C DrumSep (6-stem) to ONNX** with the STFT moved to host JS (the OpenVINO conversion shows it can be done). Run it on full songs first; use local Python (audio-separator) as the zero-effort quality reference before exporting. **Time box: 1 day.**
3. **Fallback:** band filters on the drums stem (sub <120 Hz = kick, 150–400 Hz + 1–3 kHz = clap/snare, >6 kHz = hats) plus HPSS. No download.

**Melody and FX**
1. **No model spike for synth lead vs pad vs FX:** nothing public exists. Build the DSP views on htdemucs "other" instead: **HPSS (sustained = pads/chords/risers, transient = stabs/plucks/impacts) × mid/side × low/mid/high band**. **Time box: 1 day.**
2. Optional, for full songs only: try **BS-RoFormer SW** via unblend's browser ONNX (~700 MB; time box half a day) to see whether "piano/guitar" catch house keys and stabs. Expect little gain on synths.
3. Park **SAM Audio** text prompts ("synth lead", "riser") as a local Mac Python experiment for full songs. Time box half a day, and only if 1–2 leave a real gap. It is too heavy for the browser.
