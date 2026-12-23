# Spike: can Six AM build the starting kick? (22 Dec, OR8-10)

"Lost in The Loop", Drop 1, bars 33–48, the owner's Chrome tab. All measuring ran on the loop already
in the page's memory; only numbers came out, no audio was stored or sent (C2).

**What the song's kick is:** 50 hits that line up at 0.99+ correlation with their average (one hit 0.96), so
one repeated sound. Mono, pitch falling from about 300 Hz to 46 Hz, level steady to about 130 ms, then gone by
about 180 ms. The hits alternate: beats of one parity start at 0.74 of full level, the other at 0.43, and are
1–2 dB brighter at 90–350 Hz. The owner heard this unprompted ("one slightly higher, the second more muted").

**Method:** align the hits, read the zero crossings as a phase curve, fit three decaying pitch terms, then
the level (start, rise, hold, release) and two harmonics by Nelder–Mead: 16 numbers per kick, two kicks
(alternate hits). About 35 s of fitting, unoptimised.

| | Built (even / odd hits) | Library kicks on their gold ticks |
| --- | --- | --- |
| Error against the average hit | −22.2 / −21.0 dB | n/a |
| Waveform correlation over 4 bars | 1.00 | 0.24, −0.39, −0.44 (909 round, 808 boom, Subby; order not kept, the test was still blind) |
| Bands up to 6 kHz | within 3.3 dB | n/a |
| Old closeness score | not scored | 84, 68, 84 |

**Blind test for the owner:** original against four kicks (built, 909 round, 808 boom, Subby) in random
order, level-matched, alone and then with the rest of the song.

**Result (22 Dec): the owner picked the built kick in both rounds**, before the names were shown. The bet
holds for this kick: go on to a design for building it into Make. In their words: "definitely the
closest", similar but not identical, and "it was sounding like underwater", so highs or attack are missing. One listener, one song, one pick per round.

**Limits:** one kick from one song, and a clean electronic one. Not shown for acoustic or layered kicks, claps,
hats, bass or melody. Waveform correlation is kind to a fitted copy and harsh to any recording, so the
owner's ear decides, not this table.
