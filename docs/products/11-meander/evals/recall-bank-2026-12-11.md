# Recall question bank: grade, 11 Dec 2026

Graded by `data-evals`, which did not build the bank. The engineer's code and content were not changed.
This covers `evals.md` "Your thread" row **T4** (accuracy: every question and answer traces to a graded
link, idea or thinker; bar 100%, 0 invented) and the bank's fitness for the panel. T1–T3 and T5–T8 are
not in scope here.

- **Bank:** `apps/11-meander/src/lib/recall-questions.ts` at commit `0fbfe89` (no `src` change since).
  Dump: 228 questions (philosophy 81 = 27 schools × 3; music 147 = 49 genres × 3), 664 answer items.
- **Content read alongside:** `src/content/{philosophy,music}/{links,schools,thinkers}.json`, the card's
  link verbs (`src/lib/content.ts`, `MUSIC_WORDS.verbs`) and how the card shows hallmarks and thinkers
  (`src/components/card-parts.tsx`).
- **Method:** every question, not a sample. Check 1 and check 2 mechanically (a local Python script with
  no network, which resolves each answer's `from` to the raw JSON and compares text, detail, sources and
  link ends), then every question read by hand for checks 2–5. No model or paid API was called.

## Verdict

**Not ready for the panel to be built on yet.** Three template fixes are needed first, and all three
are small:

1. **Music "fused" links are asked as "grew out of" / "come from"** (25 questions, 40 answer items).
   The card itself says "fused with it", so the bank turns the content's claim into a stronger one. In
   10 questions the result is wrong history as the content tells it: "Country music grew out of
   Traditional pop", "Samba grew out of Jazz", "Rock music grew out of American folk music revival",
   "Amapiano grew out of Afrobeats", "Dubstep grew out of Grime" and others. This breaks the T4 bar (0
   invented) and is the same kind of wrong belief as T43.
2. **Music idea questions always ask about the first hallmark**, opened or not. On the card a hallmark's
   text only shows once you open it, so a reader who opened the genre but not hallmark 1 can't answer
   (49 questions). The code already marks this as a `shortcut:`.
3. **`firstSentence` cuts at initials**, so 8 thinker details end mid-name ("Chuck Berry was a St.",
   "B.", "Richard D."). It's shared code (the card's theme summaries use it too), so fix it once there.

With those three done, plus the quick toil fixes below, the bank should pass. It is a sound base:
every answer item is copied word for word from the field it cites, with the same sources, and no link
question is the wrong way round.

## Counts per check

A question fails a check if any of its answers or its wording fails. "Link only" checks count the link
questions (philosophy 27, music 49).

| Check | Philosophy pass / fail | Music pass / fail |
| --- | --- | --- |
| 1 Traceable: answer text, detail and sources match the cited field | **81 / 0** | **147 / 0** |
| 2 Direction: right way round; "push / react against" only on opposition links (link only) | **27 / 0** | **49 / 0** |
| 3 Answerable and fair (incl. link lists over 4) | 73 / **8** | 92 / **55** (49 are one systematic fix) |
| 4 Reads well | 66 / **15** | 134 / **13** (plus one style issue across all 147, not counted) |
| 5 Weak claims: the content's reason supports the verb (link only) | **27 / 0** | 31 / **18** (10 wrong history, 8 overclaim) |
| **Questions failing at least one check** | **21 of 81** | **79 of 147** (30 without the 49 hallmark questions) |

Check 1 detail: all 664 answer items are verbatim (link answers are the link's full `reason`; idea and
thinker details are a prefix of the theme text or summary; sources are identical; every thinker belongs
to the question's school). The rewording problem sits in the **question and fact templates**, not in the
answer items, so it is counted under check 5 and in the guardrail.

Lists over 4: 54 questions have 5 or 6 answers. **47 of them are "Name one …" questions** (philosophy
ideas, and thinkers or artists): they pass, because recalling one is the ask and a long list makes it
easier, not meaningless. The **7 link questions** with 5–6 answers fail (listed below), because "What
grew out of Blues?" invites the whole list and "got it" for one of five is unclear.

## Guardrail: accuracy (T4)

| Measure | Result | Bar | Pass/fail |
| --- | --- | --- | --- |
| Answer items traced to a graded field, word for word, same sources | 664 / 664 (100%) | 100% | pass |
| Questions whose ask or fact line states more than the content does | 25 / 228 (40 answer items), all music "fused" links | 0 | **fail** |
| … of which the statement is wrong history per the content's own reason | 10 questions | 0 | **fail** |
| Link questions the wrong way round | 0 / 76 | 0 | pass |

## Every failing question

Severity: **major** = teaches a wrong belief or can't fairly be answered; **minor** = reads badly or is
too easy. "Template" fixes go in `recall-questions.ts` (or `content.ts`); "content" fixes go in the
JSON and are a content edit (re-grade that line).

### Philosophy (21)

1. `philosophy:presocratics:link`, minor. "What grew out of Presocratics?" lacks "the"; fact reads
   "Socrates and Plato and Epicureanism grew out of Presocratics". Fix (template): an inline name with
   its article ("the Presocratics"), e.g. an optional `nameInline` in schools.json or a one-entry map;
   join fact lists without a bare "and" when a name contains "and" (see S8).
2. `philosophy:presocratics:idea`, minor. "Name one big idea of Presocratics." Same fix as 1.
3. `philosophy:presocratics:who`, minor. "Name a thinker of Presocratics." Same fix as 1.
4. `philosophy:socrates-plato:idea`, minor. Answer "Who was the real Socrates?" is a question, not an
   idea. Fix (template): leave theme names ending in "?" out of "name one" answers; or (content) rename
   the theme, e.g. "The Socratic problem".
5. `philosophy:socrates-plato:who`, minor. "Name a thinker of Socrates and Plato." The answers Socrates
   and Plato are in the question. Fix (template): drop answers whose short name appears in the school
   name and, if any were dropped, ask "… other than Socrates and Plato" (answer: Xenophon).
6. `philosophy:aristotle:link`, minor. Fact "… pushed against Socrates and Plato and Presocratics"
   reads as three things. Fix (template): S8.
7. `philosophy:aristotle:who`, minor. Aristotle is in the question. Fix: as 5 ("other than Aristotle").
8. `philosophy:epicureanism:who`, minor. Epicurus is given away by "Epicureanism". Fix: as 5.
9. `philosophy:enlightenment:who`, minor. Kant is in the question; and Kant's detail says "SEP calls him
   the central figure", an unexplained abbreviation left from the source note. Fix: as 5, and (content)
   "… and is often called the central figure in modern philosophy".
10. `philosophy:utilitarianism:link`, minor. Detail "SEP places Helvétius in the radical French
    Enlightenment" (source-note phrasing); fact "grew out of Empiricism and the Enlightenment and Kant".
    Fix (content): "… Helvétius belonged to the radical French Enlightenment"; (template) S8.
11. `philosophy:utilitarianism:who`, minor. Mill's detail "was, according to SEP, the most influential
    …". Fix (content): "was arguably the most influential …" or name the Stanford Encyclopedia in full.
12. `philosophy:marxism:who`, minor. Marx is given away by "Marxism". Fix: as 5.
13. `philosophy:pragmatism:link`, minor. Fact "… against Rationalism and the Enlightenment and Kant".
    Fix: S8.
14. `philosophy:analytic:link`, minor. Fact "… German Idealism, the Enlightenment and Kant and
    Scholasticism". Fix: S8.
15. `philosophy:analytic:who`, minor. Russell's detail is cut: "…generally seen, with G." (G. E. Moore).
    Fix (template, shared): S2.
16. `philosophy:critical-theory:link`, minor. Fact "… the Enlightenment and Kant and Post-structuralism".
    Fix: S8. (Advisory too: "What did Critical Theory push against? Post-structuralism" can read as the
    1930s Frankfurt School answering 1960s France; the gloss "Habermas's critique of postmodernism"
    saves it once revealed.)
17. `philosophy:feminist-philosophy:link`, major (fairness). Five answers to "What did Feminist
    Philosophy grow out of?", and the Pragmatism detail is "Pragmatist feminism is one of the approaches
    SEP lists" (source note, says nothing to a reader). Fix (template) S3; (content) reword that reason,
    e.g. "Pragmatist feminism is one of feminist philosophy's main approaches."
18. `philosophy:buddhist-philosophy:who`, minor. "The Buddha" is given away by the name. Fix: as 5.
19. `philosophy:vedanta:idea`, minor. Answer "What is the self?" is a question. Fix: as 4.
20. `philosophy:confucianism:idea`, minor. Answer "Is human nature good?" is a question. Fix: as 4.
21. `philosophy:confucianism:who`, minor. Confucius is given away. Fix: as 5.

### Music: link questions (24)

Wrong history as the content tells it (major; all cleared by S1):

22. `music:country-music:link`. "Where did Country music come from? Traditional pop." The only link is
    fused: Nashville borrowed pop polish in the late 1950s; country was recorded at Bristol in 1927 (its
    own hallmark). After S1: "What grew out of Country music? Rock and roll; Rock music".
23. `music:samba:link`. "Where did Samba come from? Jazz." The reason is post-war samba-canção taking on
    cool-jazz tones; the card's own hallmark puts samba's roots in Black Bahian Rio. After S1: "What grew
    out of Samba? Bossa nova".
24. `music:highlife:link`. "Where did Highlife come from? Jazz" as the only answer, while its hallmark
    gives palm-wine music as a root. After S1: "What grew out of Highlife? Afrobeat; Afrobeats".
25. `music:american-folk-music-revival:link`. "What grew out of American folk music revival? Rock music."
    The link is folk rock (1965), and rock existed before it. After S1 there's no built link: ask "What
    did the folk revival fuse with?" (S1 option b) or drop the link question for this genre.
26. `music:afrobeats:link`. "What grew out of Afrobeats? Amapiano." The reason is afropiano, a later
    blend; amapiano is South African house. After S1 it's "Where did Afrobeats come from? Highlife;
    Afrobeat".
27. `music:grime-music:link`. "What grew out of Grime? Dubstep" (flagged by the builder). The reason
    is "Dubstep incorporates elements of grime", gloss "shared London roots". After S1: "Where did Grime
    come from? UK garage; Drum and bass".
28. `music:contemporary-r-b:link`. "What grew out of Contemporary R&B? UK garage; K-pop; Afrobeats." All
    three are fused (R&B vocals, R&B-shaped pop); UK garage grew from house and jungle. After S1: "Where
    did Contemporary R&B come from? Rhythm and blues".
29. `music:techno:link`. "What grew out of Techno? … Drum and bass; K-pop …" Both fused (flagged by the
    builder). After S1: "Trance; Hardcore".
30. `music:house-music:link`. Ambient is listed as a root of House, but the link is ambient house, a
    late-1980s offshoot; also 5 answers. After S1: Disco; Synth-pop; Electro; Hi-NRG (4).
31. `music:amapiano:link`. Six answers, five fused; Afrobeats is listed first as a root, though the
    content's reason is a later blend. After S1: "House".

Overclaim (minor): the reason supports an influence, not "grew out of":

32. `music:blues:link`. Traditional pop (fused, Tin Pan Alley publishing blues songs) as an offspring;
    5 answers; fact "Jazz, Rhythm and blues, Rock and roll, Rock music and Traditional pop grew out of
    Blues" reads as a jumble. S1 makes it 4; S8 for the fact.
33. `music:alternative-rock:link`. Heavy metal as a root; the reason is 1990s bands making room for
    metal inside alternative rock. S1.
34. `music:disco:link`. Samba as a root ("Disco borrowed Latin rhythms, samba among them"). S1.
35. `music:dubstep:link`. Grime as a root (same link as 27). S1.
36. `music:electronic-dance-music:link`. Trap as a root; the reason is the 2013 EDM-trap fusion. S1.
37. `music:son-cubano:link`. Funk as an offspring. The link is typed `built` but its reason is
    "Arsenio Rodríguez's son conjunto gave the bass its own melodic riff (tumbao), an idea later called
    critical to Motown, rock and funk": an influence on funk bass, not a parent. Fix (content): retype
    links[119] as `fused` (then S1 drops it from "grew out of"), or keep and accept.
38. `music:funk:link`. Son cubano as a root of Funk: same link and fix as 37.
39. `music:industrial-music:link`. Techno as an offspring via "Techno draws on electronic body music and
    Belgian new beat": EBM fed later techno, not Detroit's first. After S1 the question flips to roots
    (Krautrock; Synth-pop; Punk rock; Rock music), so it clears on its own.

Lists over 4 (fairness; S3):

40. `music:synth-pop:link`, 5 roots (all built; survives S1).
41. `music:trance-music:link`, 6 roots (5 after S1).
42. `music:k-pop:link`, 6 roots, 5 fused (1 after S1: Pop music).
    (Blues, House and Amapiano, also over 4, are items 30–32.)

Fact lines with names that contain "and" (minor; S8):

43. `music:gospel-music:link`. "Rhythm and blues, Rock and roll and Soul music grew out of Gospel music".
44. `music:salsa-music:link`. "Salsa grew out of Jazz, Rhythm and blues and Son cubano" (after S1:
    "Son cubano" alone, so this clears).
45. Not counted, same pattern and clears with S8: `rock-and-roll`, `rhythm-and-blues`, `reggae`, `funk`,
    `drum-and-bass` facts.

### Music: idea questions (49, one fix)

46. **All 49 `music:*:idea` questions**, major (fairness). Each asks about the genre's **first**
    hallmark; on the card a hallmark's text is shown only after it is opened (`card-parts.tsx`,
    `nav.openTheme`). Fix (template, the code's own `shortcut:`): pick a hallmark the reader opened
    (progress `ideas`); if none was opened, ask "Name one of {genre}'s hallmarks" (the titles are visible
    without opening) or leave the idea question out. Ids: blues, jazz, gospel-music, country-music,
    american-folk-music-revival, rock-and-roll, rock-music, heavy-metal-music, punk-rock,
    alternative-rock, rhythm-and-blues, soul-music, funk, disco, contemporary-r-b, reggae, dub-music,
    salsa-music, bossa-nova, afrobeat, reggaeton, hip-hop, trap-music, synth-pop, electro-music,
    ambient-music, house-music, techno, trance-music, drum-and-bass, uk-garage, dubstep,
    electronic-dance-music, traditional-pop, pop-music, k-pop, indie-rock, post-punk, krautrock,
    dancehall, son-cubano, samba, highlife, afrobeats, amapiano, hi-nrg, industrial-music,
    hardcore-electronic-dance-music-genre, grime-music (each prefixed `music:` and suffixed `:idea`).

    Three of them also read badly, whichever hallmark is picked:
47. `music:disco:idea`. "…which the Disco article gives as the basic difference…" (source note, T41).
    Fix (content): "…the basic difference between dance music and a rock or pop song."
48. `music:jazz:idea`. Answer "Swing is called the most important African-based rhythmic technique in
    jazz" ranks swing but never says what it is, so the reveal doesn't teach. Fix (content): open the
    hallmark with what swing feels like (from the cited section), or pick another hallmark.
49. `music:afrobeats:idea`. "What is 'Not Afrobeat' about?" The recall line describes Afrobeat (Fela),
    the other genre; the point (afrobeats is a looser, less political blend) is in sentence 2. Fix
    (content): put the afrobeats sentence first.

### Music: artist questions (7)

50–56. `music:blues:who` (B. B. King: detail "B."), `music:gospel-music:who` (Thomas A. Dorsey:
    "Thomas A."), `music:country-music:who` (Carter Family: "The Carter Family, Sara, A."),
    `music:rock-and-roll:who` (Chuck Berry: "Chuck Berry was a St."), `music:ambient-music:who`
    (Aphex Twin: "Richard D."), `music:highlife:who` (Guy Warren: "…in the Tempos with E."),
    `music:industrial-music:who` (Cabaret Voltaire: "…Stephen Mallinder, Richard H."). All minor;
    one fix, S2.

## Systematic fixes (most to fewest cleared)

| # | Fix | Where | Clears |
| --- | --- | --- | --- |
| S4 | Music idea question asks about a hallmark the reader opened; if none, "Name one of X's hallmarks" or skip | `ideaQuestion` (the existing `shortcut:`) | 49 |
| S1 | Treat `fused` apart from `built`: (a) leave fused links out of roots/offspring, so link questions use only built links; (b) if a genre has only fused links, ask "What did X fuse with?" with fact "X fused with Y", the card's own verb (`MUSIC_WORDS.verbs.fused`). I simulated (a): it clears all 10 wrong-history questions and 6 of the 8 overclaims (Son cubano ↔ Funk is typed `built`, items 37–38), brings Blues, House, K-pop and Amapiano to 4 or fewer, and leaves only the folk revival with no built link | `linksFor` / `isBuilt` | 25 questions with fused answers (items 22–36, 39, 42, 44) |
| S2 | `SENTENCE_END` must not split after an initial or "St." (e.g. require the previous word to be longer than one capital letter, or keep a short list of abbreviations) | `content.ts` `firstSentence` (shared with the card's `themeSummary`, so fix once, decision 0011) | 8 |
| S8 | Fact lists: when any name contains " and ", join with semicolons ("Socrates and Plato; Epicureanism") | `factFor`, idea and who `fact` | 7 counted + 5 uncounted |
| S5 | Who questions: drop answers whose short name appears in the school's name and say "other than …" | `whoQuestion` | 7 |
| S3 | Link lists over 4: ask "Name two …" (philosophy: "Name two traditions Feminist Philosophy grew out of"), or show the 4 the reader opened | `linkQuestion` | Feminist Philosophy, Synth-pop, Trance (after S1) |
| S6 | Leave theme names ending in "?" out of "name one" answers | `ideaQuestion` | 3 |
| S7 | A name for use mid-sentence, with its article ("the Presocratics") | content field or a one-entry map | 3 |

Content-side rewording (re-grade each changed line): items 9, 10, 11, 17, 47, 48, 49; retyping link
`music links[119]` (items 37–38).

## Advisory (not failures)

- **Philosophy asks "push against" first.** `WAYS` puts `against` before `roots` (the code comment says
  roots come first), so 17 of 27 philosophy link questions are about opposition, sometimes a side story
  over the school's defining root: Neoplatonism → "pushed against Epicureanism" (its root is Plato),
  Early Christian Philosophy → "Ancient Skepticism" (root: Neoplatonism, Stoicism), Critical Theory
  (root: Marxism). All are correct and supported; a product call whether roots should lead.
- **Mid-sentence capitals in music:** "What grew out of Blues?", "Where did Rock and roll come from?",
  "Name an artist who shaped Gospel music." The content writes genres in lower case in prose. Lower-case
  the inline name except proper nouns and acronyms (K-pop, EDM, UK garage, Hi-NRG). Affects all 147.
- **Answer names vs question names:** answers keep the aside ("Early Christian Philosophy (Patristic)",
  "Critical Theory (Frankfurt School)") while questions use the short name. Harmless; `nameOf` short
  form would match.
- **Near-trivial hallmark titles:** "Twelve bars, three chords" (Blues), "Industrial roots"
  (Hardcore), "Kwaito: slow township house" (Amapiano), "The Frankfurt sound" (Trance): the title gives
  most of the answer. Fine once S4 lets the reader's opened hallmark drive it.
- **Idea names that are history, not ideas:** "From Kant to absolute idealism" (German Idealism),
  "Logical positivism (Vienna Circle)" (Analytic), "Old schools, new life" (Renaissance). Answerable;
  worth a look if themes are renamed.

## Cost and time

$0: no model or paid API calls. Grading was done in-session; the mechanical checks ran as a local
Python script (under 1 s) against the dump and the raw content JSON.

## Not checked

- Whether the **content itself** is true to its sources: that was graded in earlier phases (R7, M5);
  here a link's `reason` is taken as the graded claim and only the bank's use of it is judged.
- T1–T3, T5–T8 (loop, play, never in the way, honest progress, time logic, the owner's week): they need
  the panel or the owner.
- The UI's reveal (whether `detail`, `gloss` and sources are all shown): there's no panel yet. The
  fairness calls assume the reveal shows text and detail together.
