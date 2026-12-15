# Recall question bank: round 3 after the 69-genre import, 15 Dec 2026

Graded by `data-evals` (not the builder), with the same standard and checks as
[11 Dec](recall-bank-2026-12-11.md) and [12 Dec](recall-bank-2026-12-12.md). The grader changed no code or
content.

- **Bank:** merged commit `042d968`. The full bank has 288 questions (philosophy 81, music 207), 345
  "if opened" hallmark versions and 1,397 answer items.
- **Comparison bank:** the bank as it was just before the merge, regenerated from `3910192` (the Your thread
  side) in a temporary worktree outside the repo, since removed.
- **In scope:**
  - All 63 questions of the 20 new genres plus Trap (renamed "Trap (with drill)"), with their 105 hallmark
    versions (330 answer items).
  - The 9 existing music link questions whose answers changed because of the new links.
  - The round-2 leftovers fixed after the 12 Dec grade: Funk, Son cubano, Industrial, Analytic Philosophy,
    and three hallmark versions. The Industrial retype also changed Synth-pop's link question.
- **Method:**
  - The local, no-network checker ran over the whole bank. It resolves every answer to its raw JSON field and
    compares text, detail, sources and link ends. It flags any fused or `notRoot` link asked as a root or
    offspring, and any link list over 4 that isn't a "Name two" question.
  - Every in-scope question and hallmark version was read by hand.
  - Dates were compared where a link's direction looked doubtful.
  - No model or paid API calls.

## Verdict

**Not ready to ship yet. One small fix is needed.** 17 questions about five of the new genres don't read as
English: "What grew out of Baroque?", "Name one of Classical period's hallmarks.", "What did 20th-century
classical react against? Romantic", "Name an artist who shaped Regional Mexican." These names work as card
titles but need an article or the noun "music" inside a sentence. A single sentence-name rule (fix A) clears
all 17.

Everything else is minor: two artist questions drop their genre's "(with …)" qualifier, and two hallmark
versions start without a clear subject. These are also small fixes.

The parts that carry the most risk pass:
- T4 accuracy: 0 claims beyond the content.
- Direction: 0 links the wrong way round.
- "Name two" applies to every list over 4.
- All seven round-2 leftovers are fixed.

## Counts

| Check | In scope (63 questions; 105 hallmark versions; 35 link questions) | Whole bank (machine checks) |
| --- | --- | --- |
| 1 Traceable | **63 / 0**; versions **105 / 0** | 288 / 0; 345 / 0 versions; 1,397 items |
| 2 Direction (link questions) | **35 / 0** | 0 failures; 0 fused or `notRoot` links asked as roots |
| 3 Answerable and fair | 61 / **2** | 0 link lists over 4 without "Name two" (Feminist Philosophy 5, Trance 6 ask "Name two") |
| 4 Reads well | 46 / **17**; versions 103 / **2** | |
| 5 Weak claims (link questions) | **35 / 0** | |
| **T4 guardrail** (0 claims beyond the content) | **pass**: every verb matches the card's verb for that link type | pass |

## What moved since 12 Dec

- **All round-2 leftovers are fixed:**
  - Son cubano → Funk is now `fused`. "Where did Funk come from?" lists Jazz; Rhythm and blues; Soul music, and
    Son cubano asks Salsa.
  - Synth-pop → Industrial and Punk → Industrial are `fused`, so Industrial now asks Krautrock; Rock music.
  - Analytic ← Pragmatism is `notRoot`, so Analytic asks Empiricism.
  - The K-pop, Ambient and Contemporary R&B hallmark versions now name their subject.
- **Synth-pop's link question changed as a side effect** (not graded before): it now asks "What grew out of
  Synth-pop? Electro; Techno; House; Hi-NRG". All four are built links whose reasons support the link. Pass.
- **9 existing link questions gained answers from the new links. All pass:**
  - Jazz gained Ragtime.
  - Heavy metal gained Psychedelic rock.
  - Rhythm and blues gained Swing (jump swing).
  - Ambient gained Minimalism.
  - Traditional pop gained Swing.
  - Krautrock gained Minimalism and Psychedelic rock.
  - Hardcore (techno) gained Acid house.
  - Trance gained Acid house; it has 6 answers and asks "Name two".
  - The folk revival question changed from "What did the American folk music revival fuse with? Rock music"
    to "What grew out of the American folk music revival? Psychedelic rock". This passes: links[22] reads
    "California folk acts followed the Byrds into folk rock, bringing psychedelic influences with them",
    with the gloss "via folk rock", and Psychedelic rock's own card says it "grew out of mid-1960s rock and
    folk rock".

## Rules on new names

- **The "the" article rule (S7)** covers philosophy plurals and "revival / movement" only. It misses five new
  names that are adjectives or periods: Baroque, Classical period, Romantic, 20th-century classical,
  Regional Mexican. This is **fail** fix A below.
- **Y8 qualifier rule:** it works where it applies, but it never covers "(with …)" asides.
  - "Hardcore (techno)" keeps its qualifier in every sentence.
  - "Trap (with drill)" and "Psychedelic rock (with prog)" become "Trap" and "Psychedelic rock", so the
    qualifier never shows up awkwardly mid-sentence. That part is fine.
  - The problem is that the answers belong to the full name: Chief Keef (drill) and King Crimson (prog).
    This is **fail** fix B below.
  - "Swing" and "Bebop" aren't ambiguous inside the app. The jazz hallmark is named "Swing feel", and every
    question using "Swing" reads as the genre ("Where did Traditional pop come from? Jazz; Swing"). Pass.
- **"Name two" for lists over 4:** applies everywhere (Trance 6, Feminist Philosophy 5). No new genre has more
  than 4 answers in a link question. Pass.

## Every failure and its fix

### Fix A (template or content, clears 17): a name for use inside a sentence

Add an optional `nameInSentence` per school, or extend `inline()`:

| Genre | Card name | In a sentence |
| --- | --- | --- |
| baroque-music | Baroque | the Baroque |
| classical-period-music | Classical period | the Classical period |
| romantic-music | Romantic | Romantic music (or the Romantic era) |
| 20th-century-classical-music | 20th-century classical | 20th-century classical music |
| regional-mexican-music | Regional Mexican | regional Mexican music |

Questions it clears:

1–3. `music:baroque-music:link` ("What grew out of Baroque?"; fact "Classical period grew out of Baroque"),
`:idea` ("Name one of Baroque's hallmarks.", "In Baroque, what is …"), `:who` ("…who shaped Baroque.").

4–6. `music:classical-period-music:link` ("Where did Classical period come from?"), `:idea`, `:who`.

7–9. `music:romantic-music:link` ("What did Romantic react against?"; fact "Romantic reacted against
Classical period"), `:idea` ("Name one of Romantic's hallmarks."), `:who`.

10–12. `music:20th-century-classical-music:link` ("What did 20th-century classical react against? Romantic";
fact "…reacted against Romantic"), `:idea`, `:who`.

13–15. `music:regional-mexican-music:link` ("What did Regional Mexican fuse with?"), `:idea`, `:who`.

16. `music:minimal-music:link`, fact "Minimalism grew out of 20th-century classical".

17. `music:cumbia:link`, fact "Cumbia fused with Reggaeton and Regional Mexican".

Answer names standing alone in a list ("Romantic", "Baroque") read fine as labels; only sentences fail.

### Fix B (template, clears 2): a "(with …)" aside reads as "X and Y" in questions

18. `music:trap-music:who`: "Name an artist who shaped Trap." includes Chief Keef, a drill artist (his detail:
    a Chicago South Side rapper; the card puts drill under this genre).
19. `music:psychedelic-rock:who`: "Name an artist who shaped Psychedelic rock." includes King Crimson, whose
    own detail calls them "a London progressive rock band".

When the aside starts with "with ", `recallName` should give "trap and drill" or "psychedelic rock and prog"
(e.g. "Name an artist who shaped psychedelic rock and prog."). The idea questions for both genres are fine:
their hallmark titles name drill and prog themselves.

### Content, clears 2 hallmark versions

20. `classical-period-music` "Bursting the frame": the recall line is "Beethoven, who studied with Haydn, gave
    his first opus number to three piano trios in 1795." That doesn't say what bursting the frame means; the
    point (the Eroica and the forces that ended the Classical style) is in sentence 2. Put that sentence first.
21. `deep-house` "Deep and jacking both": "The same Chicago pioneers made rougher music too." has no subject
    when asked alone. Name them: "Deep house's Chicago pioneers, such as Larry Heard and Marshall Jefferson,
    made rougher music too."

## Advisory (not failures)

- **Infobox-style wording in link reasons.** Some details read like a note about the source. One case was
  already passed in rounds 1–2 (`country`/`rock-music`, links[20]); the new ones are links[74] (Cumbia),
  [117] (Traditional pop), [152] and [153] (Krautrock), [184] (Acid house), [208] (Tech house), [209] (French
  house) and [210] (Ragtime/Swing). Examples:
  - "Tech house lists deep house among its roots"
  - "swing lists ragtime among its origins"
  - "Cumbiatón is listed among reggaeton's fusion genres"

  They're readable and not a source note like T41's "the Disco article gives as". Worth smoothing to "counts …
  among its roots" in a future content pass.
- **French house ← Tech house** (links[209]) rests on the French house infobox only. That is the genre's own
  infobox, so the source does credit it directly; it's not passed across from another genre as Mambo → Son
  cubano was. The content's dates (tech house late 1980s, French house early 1990s) are consistent with it.
  Pass, but it is the thinnest root among the new genres.
- **"Name an artist who shaped Baroque"** names composers as artists. That's correct but generic; "composer"
  for the Classical group would read better.
- Some hallmark versions are thin but clear: Romantic "National voices" ("Music took on a national purpose.")
  and "Progressives and conservatives" ("A split ran through German music."). The reveal carries the detail.

## Cost and time

$0, no model or paid API calls. Checker under 1 s; the comparison bank took one local vitest run (about 0.3 s).

## Not checked

- T1–T3 and T5–T8: they need the panel or the owner.
- Live source pages: claims are taken as graded in phase 5's content eval. Here only the bank's use of them is
  judged.
- Unchanged philosophy and music questions outside the scope above: the machine checks ran on them and passed,
  but I didn't reread them by hand this round.
