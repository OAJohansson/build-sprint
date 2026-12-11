# Phase 8 design round 1: Listen, every layer apart (ten directions)

Discover (decision 0028). Ten rough directions for Listen while a 16-bar loop plays: Drums split
into Kick, Claps & snares, Hats & shakers; Bass; Melody & FX through three listening aids
(Held / Struck, Centre / Wide, Low / Mid / High); Vocals. Each also shows, small, the second way
in: a song you own (drop a file, whole song split once with progress and Cancel, kept songs
with size and Remove, "kept on this computer").

Same demo throughout: Nora Vale, Hold On (Club Mix), 124 BPM, A minor, looping bars 33–48 in
Drop 1. Nothing plays; taps change solo, mute and the Melody & FX view. **All copy is draft.**

**Open:** `prototype.html` in Chrome. `1`–`9`, `0` or ←/→ switch direction; the pill top right
switches state. URL: `?v=1..10&s=ready|splitting|unsure|owned`, `&data=worst` for long names,
`&shot=1` hides the harness.

**Shots per direction:** `NN-name-1-ready-1440/1280.png` (main state), `-2-splitting-1440`
(drums still splitting, about 10 s after the loop is in memory), `-3-unsure-1440` (Claps & snares
and Wide flagged in plain words), `-4-own-song-1440/1280` (a song you own splitting).

**Seeds** (`seed.sh 4`): a leading `1` became Focus (one thing at a time), `T` became Tree, `Y`
became Room (a branching map), `9` became Nine (a grid of nine). The others come from the brief's
list and from far-away references (a record sleeve, a keyboard).

| # | Direction | The idea in one line | What it removes compared with today's Listen |
| --- | --- | --- | --- |
| 1 | Unfold | Today's whole-song lanes, kept; Drums and Melody & FX open into sub-lanes that fill only inside the loop | Nothing removed; the least change (the stem dots and Mentor pop-over are left out of the shot) |
| 2 | Tree | The loop as an outline: song → family → part, each line with S / M and a plain description; songs you own in a side column | The whole-song timeline and lane blocks |
| 3 | Desk | One column per part under a family header, a big "Alone" and "Take out" in each; no faders, no meters | The timeline; the S / M letters become words |
| 4 | Focus | One part huge in the middle (Alone / With the song / Song without it), every other part a name in a strip | Everything but one part; songs you own behind a link |
| 5 | Nine | Tiles by family, tap to hear alone; the ninth tile is "a song you own" | The timeline and lanes |
| 6 | Room | Parts placed where they sit: pitch up, width across; Centre / Wide and Low / Mid / High become regions of the room | Lanes, time and the bar grid |
| 7 | Sentence | "You're hearing the kick alone, Drop 1, bars 33–48." The choices are underlined words below it | All controls except words and three mode buttons |
| 8 | Build up | The loop as a stack from the kick up: add the next layer or take one off, or hear any layer alone | Free solo / mute combos (it's one order) |
| 9 | Sleeve | The parts as the back of a record sleeve (Side A Drums, Side B the rest); songs you own as "your crate" | The timeline; S / M become "alone" / "out" |
| 10 | Keys | Every part one key away (0 everything, 1–6 parts, Q W E listening aids, Tab switches aid); drop a file anywhere | Most of the screen's chrome; it's the keyboard |

**Not-list checks to watch** (kickoff: no mixer cockpit, nothing that looks like recording): Desk
leans furthest towards a mixer, though it has no faders, meters or waveforms. Room places parts
by measured pitch and width and says "Rough." on screen.

Not shown in this round: no WebGPU (bands, labelled rough, H8) and Make's Original per row (H4).
