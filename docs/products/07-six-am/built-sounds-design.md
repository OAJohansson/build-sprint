# Built sounds: one approach for every layer (22–23 Dec)

**Idea.** Six AM measures the original's sound as a few hundred numbers (a *recipe*), then renders that recipe
into a playable sound. The rendered sound registers in the sample store Make already uses
(`src/lib/make/kit-samples.ts`), so knobs, closeness, Mine/Original, saving and the Studio work as for a library sound.

| Layer | Recipe | Played by |
| --- | --- | --- |
| Kick, claps, hats, percussion | an optional pitch-swept tone (phase curve, level, 2 overtones) + noise in ~24 bands over ~12 time slices + width; a second recipe for alternate hits | `kit-drum.ts` (same four knobs) |
| Bass | level of each harmonic of the note over time slices + noise bands + width | `render.ts` as wave "sample" (rendered at a few pitches) |
| Chords, lead | the same harmonic recipe, solved over notes that sound together (non-negative least squares) | `poly-synth.ts`, needs a "sample" voice |
| FX | the noise-band recipe over a longer time | `fx-synth.ts` |

**C2.** The recipe is measurements (band and harmonic levels over time), not audio: noise is generated fresh, phases
aren't copied except the kick's own pitch curve. No waveform of the original is saved or sent.

**Saving.** A saved part has to carry its recipe (numbers) so the Studio can render it again after a reload:
ids like `built-kick`, recipe in the record next to `preset` and `macros`; parsers in `library.ts` whitelist it, size-capped.
A record without a recipe behaves exactly as before.

**Plug-in points.** `kit-samples.ts` (store), `kit-load.ts` `loadSample` (render from recipe instead of fetch),
`kit-drum.ts` `kitSound`/`isKitSound` (dynamic ids), `drum-synth.ts` `DrumSoundId`, `drums-make.ts` `measureRows`
/ `rowDistance` (score), `jobs.ts` `samples` (worker copies), `presets.ts` `MAKE_PRESETS` (bass), `poly-synth.ts`,
`library.ts`, `lib-loop.ts`, `lib-drawer.tsx`, `studio-drop.ts`, `mentor/lab.ts`.

**Score (step 0).** `rowDistance` weights each band × slice by its energy, so attack and highs hardly count. New one:
weight slices evenly and bands by loudness as heard, compare levels in dB with a floor, so missing highs cost.
Must rank: built > 909 round, 808 boom, Subby > 808 rusty as it comes, and drop when the highs are taken off.

**Test material.** Own-stem loops in `~/sixam-spike/data` and `clips` (true kick, clap/snare, hats, percussion;
never committed) for drums in Node. Bass, chords, lead and FX only exist inside a streamed loop, so they're
measured in the test Chrome's page memory (`/private/tmp/.../scratchpad/tempo/run.sh`, `drive.mjs`: no `--mute-audio`,
which captures silence; `suppressLocalAudioPlayback` keeps it off the speakers). Bundle the module and inject it over CDP so the loop
stays in memory while iterating.

## As built (23 Dec)

- **Whole-loop score** (`heard.ts`): distance between how two loops sound, per band and slice, weighted as the ear hears it. Closeness shown is `100·exp(−d/19)`; drums keep their per-hit score.
- **Bass** (`built-bass.ts`): the real notes, their overtones over time, the noise with them, and the pumping.
- **Chords and lead** (`built-poly.ts`): all notes solved together, each row with one shared set of overtones, how hard each note is played, and how the row ducks with the kick over a beat. The ducking is solved on its own turns: solved together with the note loudness, the two overshot each other.
- **Effects**: noise as fresh noise with the song's shape (`built-fx.ts`), plus a note gliding up or down (`built-tone.ts`): its start, climb, curve and overtones.
- **All** (`make-all.tsx`, `all.ts`): the layers are built one after another, mixed, and matched in loudness to the original's layers without vocals. "Build the whole song" saves every layer and fills the empty slots of the rebuild with them. The section it was built in, and its siblings, always get them; other sections follow the map's estimate.
- **Switching back:** the usual sounds are still in each layer's list, and a saved part without a recipe behaves as before.

**Known limits:** vocals aren't built; an open hat beside a closed one is saved but not laid out; one loop is used for the whole song, so a section with other chords gets the wrong ones; overtones of a square-like riser can be read as its main note.
