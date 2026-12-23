# Backlog

## Start here next time

### After the built layers (23 Dec)

- Kick: the independent yardstick puts a library kick nearer in 4 of 7 sections; decide by the owner's ear, then change the fit or the default.
- Bass attacks match poorly on songs it wasn't tuned on (0.1–0.5).
- Square-like risers are read as an overtone; one noise fall is heard where there is none (tgheer1).
- Sections: Fovos and Retrouve map as one long "Build" or "Intro" before a single drop.
- User test 23 Dec, still open: keep knob changes per song; a way back from the Studio to the song in Make; one name for "listen" on the way in; Suggest on a built sound; Mute and "Only this" always visible; saved parts grouped by song.
- Lost in The Loop: the map says G major, the chords read mostly G minor.

### Phase 8: hear every layer alone (owner, 28 Nov, L299, L300)

Owner's words: splitting the song "shouldn't just cover drums. It should cover all aspects of the
song", because recreating a layer by ear while hearing the full song (or the full drums) is "really
not easy". Keep SoundCloud streaming as the main way in; add songs you own as files on top.

What the Phase 7 PM found (28 Nov, web search, to re-check at kickoff):

- Today: htdemucs in the browser, live from the Deck, four parts (drums, bass, Melody & FX, vocals).
- Drums into parts: **strong** that models exist. DrumSep (MIT, HDemucs, ~335 MB ONNX, kick / snare
  / cymbals / toms; 5- and 6-part versions split hi-hat, ride, crash), LarsNet (kick, snare, toms,
  hi-hat, cymbals; CC BY-NC weights, fine since L299), an MDX23C 6-part community model. **None**
  seen running in a browser.
- Melody & FX into parts (chords, lead, pads, FX): **weak**, no good model known; htdemucs_6s adds
  only guitar and piano. Research this first; filters or the Make reader's notes may be the
  fallback.
- With streaming, C2 still holds: the finer split runs on what's in memory. A looped section (16
  bars in memory, L161) can be split in the background while it loops: the likely streaming route.
- Songs you own: split once, keep the parts on the owner's computer (IndexedDB / OPFS), no Deck
  needed; long loops, instant compare, maybe slow-down.
- Phase 7 review checks not done yet (carry): Wobble on three presets, W5b, gold hints on a real map,
  Mine / Original by ear, first taps on the preview, live Mentor after 1 Dec.
- Quick fallback if a model fails its time box: filter "listen to" buttons (low / mid / high) on a
  separated part.


Shipped on 19 Oct without the playbook's checks (owner: ship and wrap up tonight). First: the
skipped checks below, on the live URL. Then song analysis, the biggest wish.

| Idea | Why | Status |
| --- | --- | --- |
| Make for every layer (drums, other, vocals), not just bass | Owner's next wish (27 Oct) | Phase 5 (drums, melody/chords, FX; vocals later, L217) |
| Vocals in Make: a lead synth that follows the vocal's pitch (or vocal-like chops) | Left out of Phase 5 for rights and taste (L217); cheap once the melody slice reads notes | later |
| Drums in Make: "make it my own" variation of the copied pattern | Phase 5 copies the pattern (L215) | later |
| Drums in Make: a fourth "Percussion" row (rides, crashes, shakers, congas, toms) | Phase 5 reads three rows; these land in hats or kick (sound check, T124) | later |
| Make: atmosphere / texture beds (vinyl, ambience) for the Texture lane | Not FX; left out of Phase 5 (T124) | later |
| Match Make's sound to the original more closely, maybe with AI later: a model that tunes the preset and knobs to cut the closeness-test gap | Drums under the A/B helped, "sounds closer now but still not the same" (owner, 27 Oct): "Maybe we can use AI at a later stage to fine tune it?" | later |
| Clean the kick out of the separated bass in the Lab (a stronger separation model, or turning the bass down on the kick hits found in the drums) | The original bass carries some kick thump, so it sounds bigger than Mine alone (owner, 27 Oct, L213). A bigger model is too slow live; the duck would also cut real notes on the beat | later |
| Skipped checks: `break-ui` (worst-case track names, an empty track, 64 bars full), `web-design-guidelines`, then the simulated user test from `user-testing/plan.md` | Definition of done; nothing has tested the app with fresh eyes yet | next |
| Own test on the live URL, on a second device | The point of Supabase is "any device"; only one laptop has seen it | next |
| Faster first load: one request for the list and the open track, instead of two in a row | "Loading your tracks…" takes a moment on a cold server (owner, 19 Oct) | small |
| Song analysis: upload a track I love (or pick from Spotify) and see how it's built: tempo, key, sections (intro, build, drop, breakdown) and when sounds come in | Learn by studying the tracks I want to make (owner, 19 Oct). Spotify closed its audio-analysis API to new apps in late 2024, so analysing an uploaded file in the browser is the likelier route | next big piece |
| More lanes, closer to how house tracks are built: split Drums into **Kick** and **Percussion** (hats, claps, shakers), add **Melody / Lead** (riffs, piano hooks, arps), **Vocals** (hooks, chops, spoken words), **Pads / Atmosphere** apart from Chords, and **FX** (risers, impacts, downlifters) apart from top percussion; later let a lane hold two loops at once (layering) | The owner asked (19 Oct); four lanes force choices real tracks don't make, e.g. a kick and a different hat pattern can't be combined today | next |
| Freesound samples in the crate (CC0 only, owner's account and key) | Real vocals and instruments; the synth stand-ins (vocal chop, strings) sound synthetic | later |
| Real waveforms (render each recipe offline and draw its peaks) | The drawn ones are close but not true | later |
| One-move club tricks: drop, pump | Half of house music; one control each | later |
| Humming → notes (Basic Pitch) | Make a melody truly yours | v2 |
| Live jam mode (lanes, clips start on the next bar), recorded onto the timeline | The first design idea; fun for performing once the timeline works | parked |
| More sounds for more complex songs | The 24-loop crate got limiting fast (owner, 19 Oct) | done: 48 loops |

## Ears and the roadmap (from the owner's brief, 23 Oct)

Past Ears v1's stop line (`kickoff.md`). Phases are sequenced, not dated; each starts when the
previous gate is passed. Full detail in `kickoff-source.md`.

| Idea | Why | Status |
| --- | --- | --- |
| Batch analysis of a whole playlist (autoplay queue, ~6 h for 56 tracks) | Sorting the dump playlist without clicking each track | in the MVP (owner moved it in, 23 Oct) |
| Genre families: map Discogs styles to the owner's Appendix A families and show the family as the headline (F5 option B/C) | Owner chose raw styles only for the MVP (23 Oct); 24 Oct: "I think we need the mentor to make this feature good" | Phase 3, with the Mentor |
| Arrangement map (EA-6): sections and per-lane activity on the bar grid | "When does the bass come in? How long is the build?" | Phase 2 |
| Uploader metadata disagreement flag (EA-8) beyond showing the tag | "Tagged Deep House, sounds like Progressive" | Phase 2 |
| Character extras: loudness, bass weight, swing (EA-5); BPM/key stability over time (EA-4) | Ear training vocabulary | Phase 2 |
| Local audio files as a source (EA-1) | Owned tracks | Phase 2 |
| Compare two tracks side by side | "Why does this feel deeper than that?" | later |
| Built-in Mentor (ME-1–ME-8) via Claude API and a small backend for the key | Replaces Copy for Claude once proven | Phase 3 |
| Genre lessons, ear training, discovery paths (ME-3, ME-4, ME-6) | Learn the genres; Appendix A is the seed curriculum | Phase 3 |
| Genre recipes (GR-1–GR-3) | Start a track from a genre | Phase 3 |
| Studio: set key from analysis, reference track alongside (ST-2, ST-4) | Make it like this track | Phase 3 |
| Full layer model, automation lanes, mixer (ST-5–ST-10) | Real arrangements; needed by Remake | Phase 4 |
| Synth Lab: playable 303, sub, organ, reese (LA-1, LA-2) | Shape my own sounds | Phase 4 |
| Remake mode (DR-4) | Rebuild a track lane by lane with the original alongside | Phase 4 |
| Live stem separation "Neural Mix" (DR-2), offline stems for owned files (DR-3) | Hear just the bassline; personal use only, licence needed if public. Owner, 26 Oct: "only listen to the bass" of the original (Solo on the draft's lanes shipped in Phase 3, L140) | Phase 5 (last: most uncertain) |
| AI-generated loops (LA-3) | Generate new sounds; licences to check | later |
| Accounts, cloud sync, sharing, mobile, non-Chrome browsers | Out of scope for a personal tool | no (for now) |
| Mark each analysed track as filed into a playlist, with a "31 / 56 placed · 6 unsure" progress line and a per-row playlist picker | User test 23 Oct: the thing that would bring them back tomorrow | obsolete (owner, 24 Oct: sorted *B b baaangers* by hand) |
| Search / type-to-filter in long lists | User test 23 Oct | done (24 Oct fix pass) |
| Design to 9/10 (final critic, 7/10): one toolbar with one status slot instead of three stacked bars; listening state in one place; Style columns wider, Track capped ~380 px; quieter in-row "Analyse"; two-line empty state | Founder eval report, 24 Oct | done (25 Oct cleanup: critic 9/10, L99, T46) |
| Sharper house sub-genres: map Discogs styles to the owner's families (deep, jackin', melodic, ballroom) with their own rules, or a second signal (swing, chords) | Validation: plain House tops 6/10 | Phase 3, with the Mentor (owner, 24 Oct) |
| Stability check and a single 10-track queue run in real Chrome; a geo-blocked track | Not evidenced in the eval report | next |
| Play a filtered list one track after another ("hear all my deep house in a row") | Owner wants it (24 Oct), after v1.1 | next |
| Genre counts and tagged share in the filter bar ("31 of 56 tagged · deep house 9 …"), each count a filter | User test v1.1 (24 Oct) | later |
| Empty-filter message: count "Not available in your region" tracks apart from "not analysed yet" | User re-check v1.1 (N2) | later |
| ME-7 remake coaching | Owner, 24 Oct: consider when building the Studio Lab and Remake mode | later |
| "Your styles" strip: accepted groups and My genres with track counts and BPM ranges, suggestions taken | Mentor user test (24 Oct) | later |
| Dev-only reset of the Mentor store for clean-start tests | Mentor user test (24 Oct) | later |
| Mentor polish from the last re-check: Studio header overflows with a draft open (Save 14 px tall); warn before leaving an unsaved draft; hide accept buttons on superseded suggest turns; lead suggestions with the pick; draft playhead at bar 1; no request on / before the code | Mentor re-check 24 Oct (N9–N14) | done (25 Oct cleanup, T40–T45) |
| A saved track opens at bar 1 (today every saved track opens at bar 37, the demo's mid-song start) | User test 25 Oct (D1, major) | next (small) |
| "This track" follows a row selected after the last answer; the accept button names the track ("Set Lost in The Loop to Deep house"). Reverses part of L86/T35, so the owner's call | User test 25 Oct (C1, major) | owner to decide |
| Analyse polish left by the critic at 9/10: tell the two % headers apart; actions (Analyse, Cancel) vs passive statuses; toolbar stays one row with the Mentor open; drop the Mentor button's pressed look while the panel shows its own close | Critic 25 Oct, round 2 | later |
| Fewer columns: drop Also/% and Tone from the table (both in the strip) so Track gets the room | Critic 25 Oct, round 1 (kept for now: not in the owner's two rows) | owner to decide |
| Sandbox: reset the in-memory Mentor chat between test runs (or a thread per run) | User test 25 Oct | later |

## Phase 3 follow-ups (26 Oct)

| Idea | Why | Status |
| --- | --- | --- |
| Tone Transport one-tick slip at some tempos (≤ 3.5 ms at 90 BPM) in the offline/Transport path | X3 finding F1; under the 5 ms bar above 62.5 BPM | later |
| Section labelling: merge repeated same-label pieces in the ruler, label by role (build before a drop, cooldown near the end), catch intro → build; then re-run X1 (0/5 twice: recall 74%, precision 57%) | X1 failed; the map's ruler shows e.g. six "Intro" sections | next |
| A real listen of the owner's own loved tracks to judge the map by ear (no public section times exist for the 10 validation tracks) | X1 can only be scored on public annotated tracks | owner review |
| "Add to lane" for synths and kits never overwrites (AI loops already don't) | user test F1 scope | next (small) |
| Store AI loop try reasons (now shown once) | L136 | later |
| Reference layers shown faintly above the Studio lanes ("what's left to fill to get the same DNA") | user test: most wanted next | next big piece |
| Pasting two links separated by a space in Analyse adds only the first | Found in the follow-up pass | later (small) |
| Studio minors from break-ui/web guidelines (26 Oct): no zoom/scroll on long tracks (3 px blocks at 512 bars); ruler not settable by keyboard; crate names wrap at 1024; no empty-track hint; arrow-key moves overwrite neighbours; subtle focus on the name field; mixed RTL names truncate mid-word; disabled Undo faint | Studio ship checks (L142) | later |
| Follow-up leftovers: Studio ruler numbers 2.40:1; blank SoundCloud widget while a track loads; first visit sends two requests (creates "My first track"); crate names wrap at 1024 | User test 26 Oct (follow-up) | later |

## Lab follow-ups (owner, 26 Oct, L160)

| Idea | Why | Status |
| --- | --- | --- |
| **Sub and Weight knobs in Make (next slice):** a clean sine sub layer with a level knob under a driven, harmonically rich body ("Weight" = saturation into 100–400 Hz) | Owner's review: "My sound is way thinner… the heaviness of the bass is missing." Measured: the original bass has 56 % of its energy at 100–400 Hz (the body), Mine puts ~85 % below 100 Hz (deep sub laptops barely play); octave and level match are right | done (L210, PR 95) |
| Sample search by sound (Splice-like) | Find a real sample close to the part you hear | later |
| Closeness meter (how near my sound is to the part) | Feedback while matching by ear | later |
| Mixer with sends and sidechain pump | Real mixes; house's pump | later |
| Automation lanes | Filter sweeps and builds | later |
| Slow-down for owned files | Hear fast parts note by note (the SoundCloud widget can't) | later |
| Live drum split (kick, snare, hats as separate soloable parts) | Only Moises does it; experiment | experiment |
| ME-7 remake coaching | Mentor coaches a remake lane by lane | later |
| Real estimated sub-layers for Bass, Other and Vocals (from the separated parts) | User test LS1-1: only Drums shows what's inside | next |
| Filter knob on the transport? (removed with the lane model, L200) | The owner accepted its removal for the MVP | later |
| Studio overwrite trims a neighbour by whole loop passes (a 1-bar overlap cut 8 bars); trim only the covered bars or show the cut | S5 re-check S5-10 | next (small) |
| Lab note card: a horizontal leader to its dot when the card sits past the playhead, far from the dot | final polish T112 | later (small) |

## Viability risks if Six AM is ever shared or charged for (owner's north star, 12 Nov)

| Risk | Why it matters | What would have to change |
| --- | --- | --- |
| Essentia / Discogs-EffNet models are licensed for non-commercial use only | Genre and style reading (Ears) could not ship in a paid product as is | A commercial licence from the Essentia team (UPF), or a model with a commercial licence, or drop genre reading from the paid tier |
| SoundCloud tab capture of other people's tracks | Capturing and separating someone else's track raises rights questions even when nothing is stored (rule C2 keeps originals in memory only, never stored, saved or uploaded) | Keep C2; make clear the output is the user's own sounds and tracks; check SoundCloud's terms and get legal advice before charging; consider the user's own files or licensed sources instead |
| Stable Audio and Claude API costs per user | Free for the owner today on their own keys; a paid product pays per call | Per-user limits and pricing that covers the calls |
| Make drums: flammed claps timed a little late (3 of 15 at 11 ms on Lost 21–28) | D-R1, L244; needs a real 1–2.8 kHz envelope of the flam | later |

## Melody in Make (moved out of Phase 5, L247)

| Idea | Why | When |
| --- | --- | --- |
| Melody / chords in Make: a note reader that gets real chord stabs right (≥ 70 % of chord notes on Lost in the Loop 69–76) | Plain DSP 35–37 %, Basic Pitch 13 % on the real separated part (13 Nov); Basic Pitch did read Mason's monophonic riff as one Lead row. Try: a chord-recognition model on the separated part, a polyphonic transcriber trained on synths, or reading chords as names (root + quality) and voicing them ourselves. Everything else (poly synth, presets, Suggest, A/B, Save to Chords/Pads/Lead) is built behind the flag | next phase |
| Basic Pitch for leads only | It read single-note riffs well (6/6) but disposed its own tensors after the first read (fix the tf scope first). The try is in commit bf7164c (removed after L247) | with the above |
- Chord reader: U-2 (Fm stabs read B♭sus2 / C♯maj7), false 7ths on triads, CH-7 Gdim on the held-out loop, held pads re-struck on swells (H3 64 % after round 2). Next idea: decide the chord per held span, not per onset (26 Nov).
- Graders: a `?loop=69-76` parameter or a seed `--loop` option, so testers don't need `setLoop` (26 Nov).
- Lead guard: the chords' own notes share reads 0.13 live on Lost (expected ≥ 0.6 on its fixture); find why before trusting it on a chord-voice line above C3 (26 Nov).
- Theory spelling TH-4: E♭dim's fifth spelled A, should be B𝄫 (rare, a diminished chord the reader names) (26 Nov).
- Layout at 1280 × 720: selecting a lead note scrolls the lead header under the sticky rows (grid + move row don't fit); Bass on Mason starts with A/B half under the save bar (Phase 5 layout, scroll fixes it) (26 Nov).
- Design polish after Phase 6: mood lines wrap at 1280, half-bar names ~10 px, playhead over chord names, knob row cut by normal scroll at 1440 × 900 (critic 8/10) (26 Nov).

## For Phase 7 (owner, 27 Nov, L265)
- **Many more starting sounds** for bass and drums (owner: "four is too few; tweaking the knobs doesn't make much difference"). Three routes to weigh at kickoff: more synth presets plus a richer engine (cheap, same family of sound); a free-to-use one-shot sample kit (CC0, licence checked) for drums and sampled basses; and loading your own sample packs, kept in the browser. Research the licences first.
- **Rebuild the song in the Studio** (OR6-2): the original's sections laid out to fill with your saved parts, switch to the original to compare.
- **Fix drums by ear** (OR6-3): tap a hit to remove or add it, mute any row; more drum rows (open hat, shaker/percussion, ride) so high sounds stop piling onto Hats.
- **Listen's "Other" → "Melody & FX"** (OR6-1).
- **Click to jump in Make** (OR6-5): in Bass, Drums, Melody and FX, click a spot on the loop's bars to play from there, like the Studio's timeline.
- **Load your own sample packs** (L266): pick a folder in Chrome, sounds kept in the browser only (IndexedDB / OPFS), never uploaded; once the CC0 kit runs out (`research-sounds.md`, route C).
- Build-time design fixes from the critic's round 3b (9/10): worst-case rebuild grid ends at the side panel with a scroll cue; "Breakdown" fits; narrow counts read "2 to fill" or nothing; Ride's "Your turn" line clear of the shelf at 1280; blank-cell hover / focus outline (27 Nov).
- Viability risk (L283): tonejs-instruments' sampled basses are CC BY 3.0 but its README doesn't say where the recordings came from; check before charging, or swap for basses recorded by a known author.
- Drum reader: clap / snare bodies land on Closed hat (D7-13, 0–83 % of the row per loop); open-vs-closed hats need more than energy gates (D7-12: 44 % / 31 %; try a small classifier on labelled real hits); hat onsets ~18 ms early (D7-15) (27 Nov).
- "Save drums" for all edited rows at once (U7-16); today Save is per row because each row lands on its own Studio lane (27 Nov).

## For later (Phase 8, 15 Dec)
- Make's workbench density (knobs, Mentor, mute / solo rows): critic held clutter and feel at 1/2 across rounds 2–5 (T264); a calmer Make is its own phase.
- Progress dots on Make's Drums tab (kick, clap, hats), each filling when the row passes a closeness bar or is saved: "which drum is next?" (U8 slice 1 test, 15 Dec).
- "What's left in the top" line in Make's tab bar (chords ✓ · lead – · pads –), filling as rows are saved (U9 slice 2 test, 15 Dec).
- Owned songs: "carry on in Make" from the row, and a "17 to fill → 9 to fill" cell per song from its rebuild (U10 slice 3 test, 15 Dec).
- Owned songs' parts as FLAC in a worker (about 40–55 % smaller, lossless) if the ~1.4 MB per second bites (15 Dec).
- Songs whose tempo wanders (KI/KI remix reads 145–148 BPM across its length): one steady bar grid can't fit them, so their bars drift; needs a grid that follows the beat (22 Dec).
