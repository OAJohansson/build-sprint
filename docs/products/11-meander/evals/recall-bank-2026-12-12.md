# Recall question bank: re-grade after fixes, 12 Dec 2026

Second round by `data-evals` (not the builder), same standard and checks as
[the 11 Dec grade](recall-bank-2026-12-11.md). Code and content were not changed by the grader.

- **Bank:** `apps/11-meander/src/lib/recall-questions.ts` at `b5d0999`. Dump: 228 questions (philosophy 81,
  music 147) plus **245 per-hallmark versions** (the "[if opened …]" questions `forReader` swaps in), 1,079
  answer items. Pre-fix dump `bank-old.json` used for the comparison.
- **Method:** the same local, no-network checker, extended for the hallmark versions and the new `fused` way
  (every answer resolved to its raw JSON field; text, detail, sources and link ends compared; any `fused`
  link under roots/offspring flagged). Then every question and every hallmark version read by hand. The
  8 content rewordings were checked against the evidence quotes saved in `eval-content-log.jsonl` and
  `eval-pilot/` from the earlier content grades. `firstSentence` old vs new was diffed across all theme
  texts and summaries in both fields. No model or paid API calls.

## Verdict

**Ready for the panel to be built on.** T4 passes: every answer is verbatim from its cited field, and every
question now uses the same verb the card shows for that link type ("grew out of" for built, "fused with"
for fused, "pushed back on / reacted against" for opposition). None of the 10 wrong-history questions
remain. Left over are **4 minor weak-link questions and 3 minor hallmark wordings, all content-side**. They
don't change the bank's shape, so the UI can go ahead; fix them before the slice ships. The 4 weak links
are the same kind of thing as Son cubano → Funk, judged below.

## What moved

| Check | 11 Dec philosophy | 12 Dec philosophy | 11 Dec music | 12 Dec music |
| --- | --- | --- | --- | --- |
| 1 Traceable | 81 / 0 | **81 / 0** | 147 / 0 | **147 / 0** (+ 245 / 0 hallmark versions) |
| 2 Direction (link questions) | 27 / 0 | **27 / 0** | 49 / 0 | **49 / 0** |
| 3 Answerable and fair | 73 / 8 | **81 / 0** | 92 / 55 | **147 / 0** |
| 4 Reads well | 66 / 15 | **81 / 0** | 134 / 13 | **147 / 0** (hallmark versions 242 / 3) |
| 5 Weak claims (link questions) | 27 / 0 | 26 / **1** | 31 / 18 | 46 / **3** |
| Questions failing any check | 21 | **1** | 79 | **3** (+ 3 hallmark versions) |
| **T4 guardrail** | | | 25 questions overstate the content; 10 wrong history | **0 overstate; 0 wrong history: pass** |

Check 5 for philosophy went from 0 to 1 because the order now asks roots first (T168). That surfaced one
weak built link (Analytic ← Pragmatism) that the old order, opposition first, had kept hidden.

### Claimed fixes, verified

| Fix | Verified | Evidence |
| --- | --- | --- |
| S1 fused never as roots/offspring; "fuse with" only as a last resort | yes | 0 fused links under roots/offspring (checker). The only `fused` question is the folk revival, "What did the American folk music revival fuse with? Rock music". All 10 wrong-history items are gone (Country now asks what grew out of it: Rock and roll; Rock music. Samba → Bossa nova; Grime ← UK garage, Drum and bass; Amapiano ← House; and so on) |
| Roots-first order (T168) | yes | philosophy: roots 20, against 4, opposed-by 2, offspring 1. Neoplatonism ← Plato and Aristotle; Critical Theory ← Marxism and German Idealism |
| S2 `firstSentence` | yes | All 8 cut details are whole (B. B. King, Thomas A. Dorsey, Carter Family, Chuck Berry, Aphex Twin, Guy Warren, Cabaret Voltaire, Russell). The old/new diff across all content changes exactly 11 strings and no others. The 3 card theme summaries are now correct where they used to be cut: rock-music themes[2] (was cut at "'Mr."), contemporary-r-b themes[2] (was "Mary J."), highlife themes[3] (was "E.K.") |
| S3 "Name two" over 4 | yes | Feminist Philosophy, Synth-pop and Trance ask "Name two …"; no link question has more than 4 answers with `recall: all` |
| S4 hallmark fairness | yes | The default is "Name one of X's hallmarks" (titles show on the card without opening). Once a hallmark is opened, that hallmark's version is asked |
| S5 "other than …" | yes | The 7 give-aways now say "other than": Socrates and Plato, Aristotle, Epicurus, Kant, Marx, the Buddha, Confucius. No false positives in music |
| S6 question-shaped themes | yes | "Who was the real Socrates?", "What is the self?" and "Is human nature good?" are out of the answers |
| S7 articles | yes | "the Presocratics" (×3) and "the American folk music revival" |
| S8 fact lists | yes | Lists use semicolons whenever a name contains "and" or a comma |

### The 8 content rewordings

| Line | Same claim and source? | Pass/fail |
| --- | --- | --- |
| philosophy links[21] Lipsius: "is seen as the most important figure of the Neo-Stoic movement" | yes. The saved evidence is SEP "The most important figure in the Neo-Stoic movement was Justus Lipsius"; "is seen as" is slightly softer | pass |
| links[31] Helvétius: "belonged to the radical French Enlightenment" | yes. Same claim as the graded "SEP places Helvétius in the radical French Enlightenment" (supported), now without the attribution | pass |
| links[53]: "Pragmatist feminism is one of the approaches within feminist philosophy" | yes. The SEP section "3. Approaches to Feminism" lists pragmatist feminism | pass |
| Kant summary: "is seen as the central figure in modern philosophy" | yes. SEP intro: "Kant … is the central figure in modern philosophy" | pass |
| Mill summary: "arguably the most influential English-language philosopher of the nineteenth century" | yes. SEP intro, same words; "arguably" softens it | pass |
| Disco themes[0]: "…every beat of the bar: the basic difference between dance music and a rock or pop song" | yes. Same claim, same section, attribution dropped | pass |
| Jazz themes[0]: "Swing is a rhythmic feel, called the most important African-based…" | the claim is kept; "is a rhythmic feel" is a new gloss on the title. It agrees with the cited section, which the earlier grade quoted as describing swing as uneven, triple subdivisions over a steady pulse | pass (advisory: the answer still doesn't say what swing is; the card's own "Listen for" line has the sourced description and could be reused) |
| Afrobeats themes[0]: reordered so the afrobeats sentence comes first | yes. Same three claims, same source, and the recall line is now about afrobeats | pass |

### Son cubano → Funk (music links[119], T169): not enough for a recall root

The type's only source is the **Mambo** infobox: "derivatives: Cha-cha-cha, salsa, funk, dengue" (corpus,
strength "infobox only"). That is about mambo, a later son-derived style that isn't in the app. Saying
"son cubano gave rise to funk" moves a derivative from mambo up to son, which is a step the source doesn't
take. The prose source on the card (Arsenio Rodríguez) supports an influence: the melodic bass riff, "an idea
later called critical to Motown, rock and funk". A recall question is stricter than a line on the globe. It
asks the reader to recall Son cubano next to Jazz, Rhythm and blues and Soul as where Funk came from
(`recall: all`), and it files "Funk grew out of … Son cubano" in what you kept. **Fix (content):** retype
links[119] as `fused`, the card's "fused with it", which the prose does support. The other option is to
leave infobox-only links out of recall questions. Either way, Funk asks Jazz; Rhythm and blues; Soul music,
and Son cubano asks Salsa.

## Remaining failures (all minor, content-side)

1. `music:funk:link` and 2. `music:son-cubano:link`: links[119], above.
3. `music:industrial-music:link`, "Where did Industrial come from? Krautrock; Synth-pop; Punk rock; Rock
   music". Two of the reasons are about EBM, a later strand: links[142] "The synth-pop of The Human League
   and Fad Gadget is among the influences on EBM", and links[143] "EBM grew out of both punk and industrial
   cultures". The second one makes industrial a co-parent of EBM, not a child of punk. The glosses ("synth-pop
   into EBM", "punk gets electronic") soften it once revealed. Fix: retype both as `fused`; Industrial would
   then ask Krautrock; Rock music.
4. `philosophy:analytic:link`, "What did Analytic Philosophy grow out of? Pragmatism; Empiricism". The
   Pragmatism reason (links[40]) is "C. I. Lewis and Quine developed pragmatist themes inside the analytic
   tradition", which is mid-century influence inside a tradition that already existed, not a root. Philosophy
   has no `fused` type. Fix: a per-link "not a root" flag, or accept it with the gloss "Quine's pragmatist
   themes". The owner's call; it's minor.
5. Hallmark versions whose first sentence has no referent when asked alone. On reveal, the rest of the text
   follows.
   - `k-pop` "The idol system": "The band's success with teenagers…" (which band?).
   - `ambient-music` "Ignorable and interesting": "Eno coined the term…" (which term?).
   - `contemporary-r-b` "Disco goes electronic": "The closest forerunner came…" (of what?).

   Fix (content): name it ("Seo Taiji and Boys' success…", "Eno coined 'ambient'…", "Contemporary R&B's
   closest forerunner…").

## Advisory (not failures)

- **Mid-sentence capitals** ("What grew out of Blues?") are kept on purpose ("Genre names keep their
  capitals"). It's a style call, not an error.
- "Name a thinker of Socrates and Plato other than Socrates and Plato." is clunky but clear (answer:
  Xenophon).
- Fact for Aristotle, "…grew out of Socrates and Plato, then pushed against it": "it" refers to the one
  school, so it's correct, though it reads like it means two people.
- Rock music ← Traditional pop ("Rock lyrics took some of their themes from the Tin Pan Alley pop
  tradition") is a soft root. It's one of four answers and supported as written.

## Cost and time

$0, with no model or paid API calls. The checker runs in under 1 s; reading was done in-session.

## Not checked

- T1–T3 and T5–T8 (the loop, play, never in the way, honest progress, time logic, the owner's week): they
  need the panel or the owner.
- `forReader` at run time: graded from the dump's hallmark versions, not from a reader's real progress.
  The first opened hallmark wins.
- Live source pages: the rewordings were checked against the evidence saved from earlier grades, not
  fetched again.
