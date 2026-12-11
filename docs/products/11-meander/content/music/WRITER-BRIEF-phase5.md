# Writer brief, phase 5 addendum (slice 2, L69 and L77)

Read `WRITER-BRIEF.md` beside this file first: its rules and shape still hold. This page changes
only what follows.

## Where things are
- The corpus folder is `apps/11-meander/.corpus/phase5/` in the worktree (git-ignored). It has `index.json`,
  `corpus/`, `genres.json` (the 20 genres under `genres`, plus `extensions` for existing cards, such as
  trap's drill hallmark), `links.json` (the only allowed links that touch a new genre) and
  `research-report.md` (read its "Writers must watch" and thin-coverage notes).
- The validator: `python3 -I tools/validate_full.py <your file>`, run from the corpus folder.
- The existing 49 cards are in `docs/products/11-meander/content/music/full.json`. Read 2–3 of them for
  tone and shape, and never edit that file.
- Write your output to `apps/11-meander/.corpus/phase5/out/<batch>.json`, as a JSON array of cards.

## New rules
- **Classical** (family `classical`): the "artists" are composers. `recordings` are landmark works with
  `kind: "piece"` (for example "Brandenburg Concertos"). Each composer's `recording` is a piece their own
  article names as notable, also with `kind: "piece"`. Gloss period terms for a newcomer, such as basso
  continuo or sonata form. 20th-century classical also covers modernism, so its tagline must say that
  it is a century of several movements, not one style. Minimalism is a movement, not a period, so say
  that in its description.
- **Folded genres:** psychedelic rock's card is named "Psychedelic rock (with prog)". Its 5 hallmarks
  include one or two on progressive rock, from the Progressive rock article (listed under
  `also_covers`), and its artists include the prog acts genres.json names.
- **Links written against time:** disco → Hindi film music, rock → Hindi film music and
  trap → regional Mexican run from a newer genre into an older tradition. Keep them only as
  `fused_with`, with a label that says what was borrowed ("took in disco's beat"). Never label them as
  roots.
- **Shared artists** that already have a card elsewhere (Marshall Jefferson, Kelli Hand, Charlie
  Parker): write their entry fresh from the corpus. Don't copy the old card's text.
- **Thin sources:** when the corpus can't support 5 hallmarks or 3 recordings, write fewer of them and say so in
  your report. Never fill a gap with what you know.

## Report
Give the counts, the validator output (0 errors), everything thin or uncertain, and every place where
you wrote fewer items than the shape asks for. Don't paste the file.
