# Backlog

| Idea | Why | Status |
| --- | --- | --- |
| Generate a map live from any typed topic (Fable) | The next rung once the hop is proven; needs live accuracy checks | Later (L6) |
| More fields: psychology, history | Owner's other interests | Later (L6) |
| Non-Western traditions (Chinese, Indian, African, Islamic philosophy) | Western-only is a scope cut, not a judgement | Later (L6) |
| Levels deeper than a thinker (single works, concepts) | Stop line for the MVP | Later (L6) |
| Study inside the app (Socratic modules, quizzes) | Claude already does this well; the MVP hands off with a prompt | Later (L6) |
| Search for a school or thinker | Pays off with more fields | Later |
| A sentence explaining each link | Labels first | Later |
| Further reading per thinker | The Claude prompt covers going deeper today | Later |
| Share or download the map | No one to share with yet | Later |
| Clear my history | A browser reset does it for now | Later |
| Romanticism as a school on the globe | Left out of the 23 (L17) | Later |
| Re-run the API judge on the ~195 items graded in-session (after 1 Dec, cached) | Closes the method caveat on the content evals | Later |
| "Next on your thread": suggest 1–2 unvisited schools linked to where you've been, with a reason | User test F5; the most direct test of the hop bet | Next |
| Era cues on the overview (time direction, faint era words) | User test F1; job 1 scored 3/5 | Next |
| Mark 2–3 neighbours to try first on busy schools | User test F4 (Enlightenment lights 8) | Later |
| Hover reason tag can cover a dim label behind it | Seen on the final build | Later |
| Focus in the URL (?school=) so a school can be linked and survives reload | `// shortcut:` in meander.tsx | Later |
| Rethink "Your thread": it records every click, so browsing counts as a visit (feedback #22) | The owner isn't sure it adds value; it also inflates the day-7 check | Later |
| "Place it" check: after a section, ask which big idea it belongs to (the learner builds the skeleton). The strongest evidence in research-learning.md; the next slice after the skeleton (L26) | Later |
| Other kinds of size in the skeleton: how far apart the thinkers stand (a themes × thinkers grid), reach into other fields, progress. Progress meters need a test first (the evidence is mixed) | Later |
| Progress in Your thread: a school is in progress once started and done after all its articles are read; later, quizzes started and finished (#37) | Needs the articles in the app first | Next |
| Menu bar: Your thread, later field switching and more (#38) | Owner's idea; design with #37 | Next |
| Further reading per school: the sources we already have, labelled "start here" and "go deeper" (#39) | Replaces the lost Claude prompt; in-app quiz ("Place it") does the active part | Next |
| A second knowledge field: a music globe (genres, house inside), switched from the menu (#40) | Tests whether the skeleton method travels beyond philosophy; sources are less canonical than SEP | Later (own phase) |
| Product strategy: who else would want this, and would they pay? Positioning and the riskiest assumption before building for others (#40) | Owner wants to start thinking about value | Later (own session) |
| Timeline mode: switch between the globe and a timeline that shows where it all started (#41) | Answers "where did it start?"; the era-cues item (F1) is the small version | Next |
| Non-Western philosophy: Buddhist, Hindu and other traditions (#42) | Owner's priority after the first batch of feedback; needs its own sources and a decision on how links cross traditions | Next (own phase) |
| Globe grouped by tradition or era, so East/West and ancient/modern read at a glance (#43) | Design exploration; risk of more clutter | Next phase |
| Your thread in its own place, with a card redesign and new wording (#44) | Out of the view switch | Next phase |
| Timeline hover links: calmer or different (#45) | They look messy | Next phase |
| A proper menu (#46) | Room for fields, settings, about | Next phase |

## Next iteration (from the 22 Dec wrap-up)

The owner called this "a good first MVP" with "a lot of things we need to fix". **First step: collect the owner's own list**, then rank it with the known gaps below.

- **Confirm or undo L78:** on the laptop, a picked group's name no longer shows over the globe.
- **Check two late-2026 facts by hand:** La Monte Young's death (4 Dec 2026) and the dropped accusation against Julio Iglesias. Also decide whether a music card should mention the accusation at all.
- **Search for a school or genre:** reaching something in another topic takes 3 actions (S1).
- **Timeline with Jazz open:** its link curves vanish where they cross the earliest genre names.
- **Timeline scrolled to the end:** the left side is empty.
- **Phone globe:** some dots have no names.
- **Accessibility:** 200% zoom and a real screen reader are unchecked.
- **One week of use:** read T7 and T8 (recall answered, recall kept) before adding to Your thread.
- **Your thread, "This week you recalled …":** progress over time (Y14).

## Built in phase 5: a globe you spin (owner idea, 28 Nov)

- **The idea:** draw the globe as a real sphere: the front half shows, you drag to spin it, and the back side waits round the curve. Calmer (about half the labels on screen at once) and more fun to wander. Wanted alongside classical, tech house and the other missing genres, so the extra room carries more genres without crowding.
- **What it costs:** today `project()` in `src/lib/globe.ts` flattens the whole sphere onto one disc so every genre shows at once (job 1, eval M1). A real globe gives that up (Munzner's "no unjustified 3D": anything hidden is a cost). Ideas to keep an overview: the family list as the whole map, faint dots for the back side.
- **How:** a prototype next to today's globe, both fields (they share it); the owner picks from screenshots (design picks are the owner's). Open question for the owner: on first open, does seeing everything at once matter, or is finding by spinning more fun?
- **Genres with it:** classical is a scope change (the map is popular music from 1900; the timeline starts in 1900, and classical needs its own family). Tech house and other sub-genres under house (L57). All through the coverage check M8.

## Coverage check for philosophy (feedback 49)

- Run the coverage check (M8) on the 27 philosophy schools: an independent grader compares the list with outside references (SEP and IEP tables of contents, a standard survey such as Copleston or the Routledge Encyclopedia's top-level entries, and university introduction syllabi). It lists any major school missing, ranked, for the owner to pick from.

## From the coverage re-check (28 Nov)

- **More genres (L59 backlog, plus the tester's gut check):** regional Mexican, cumbia and Latin pop, filmi / Bollywood, J-pop, drill, psychedelic and progressive rock, ragtime, swing, Eurodance, trip hop. Run M8 again before adding.
- **Coverage nice-to-haves (S6, 11 Dec):** Christian music as "gospel (with CCM)", grunge named in alternative rock, early music (if the timeline goes before 1600), Afro house / gqom, garage house, bluegrass, tango, bachata, calypso / soca. Next merge candidate: indie into alternative rock.
- **One-sided links (S7 final check):** 72 links between phase 4 cards sit on only one of their two cards (e.g. hip-hop → K-pop); the importer shows them on both, but the content breaks the both-ends rule. Add the missing ends with the next content pass.
- **Softer relation words (user test 15 Dec, F3):** the ring word comes from the link kind, so precursor links read too strong ("reggae grew out of jazz", where the card says reggae's precursors drew on jazz), and one pair can hold only one relation (Romantic both grew out of and reacted against Classical). Needs a "drew on" kind or two relations per pair; Your thread's questions read the kinds too, so change both together.
- **Trace back:** from any genre to its oldest ancestor, drawn on the timeline (tester's top idea, 15 Dec). Also a "groups explored" strip.
- **Find a genre:** a search on the globe that also says "not on the map yet" (re-test F5).
- **Side links lighter:** show minor fusions (grime with indie, K-pop with techno) fainter or folded into "N more" (F3).
- **Reason next to the neighbour:** move the hover reason from the bottom edge to beside the hovered neighbour (F4).
- **Sub-genres under house:** deep, acid, tech house (tester asked again).

## From the phase 4 planning (27 Nov)

- More fields after music: architecture, fashion, political science (capitalism and others next to Marxism), the history of ideas.
- **Field idea, needs research (owner, 29 Nov): mental models for high-level thinking.** Problem: someone who wants to think better hears names like Bayesian, dialectic or counterfactual thinking but has no map of how these ways of thinking relate, which grew from which, or when to reach for one. Candidates the owner named: causal, abstract, non-linear, recursive, epistemic, heuristic, Bayesian, dialectic, integrative, probabilistic, hypothetical, counterfactual and lateral thinking ("etc"). Before it's a field: the coverage check (M8) and a source base that can be graded, the way SEP serves philosophy.
- **Field idea, needs research (owner, 29 Nov): the art of conversation.** Problem: conversations stay flat because people don't know how to move through feelings: "bring in emotions, introduce tension, move between emotions, don't just stay with sadness for example, include some laughter too". A map of conversational moves and how they lead into each other. Before it's a field: the coverage check (M8) and a source base that can be graded, the way SEP serves philosophy.
- Learning depth: quizzes, spaced repetition, a Socratic AI that asks follow-up questions about what you just read (needs a cost-per-user estimate first).
- Willingness to pay: put the product in front of real people with a pricing page or a waitlist.

## From the phase 4 music test (27 Nov)

- **Your trail:** the chain of genres opened, in order, each with its link word and one record, as a listening path you can save or share (user test's biggest idea).
- **Real playback:** direct links or a playlist (Spotify / Apple Music) for a thread instead of a YouTube search; the tester's top "would pay for".
- **Sub-genres under house** (deep, acid, Chicago, French) and other big genres: a level below the genre.
- **Direct record links** for the 3 landmark records per genre.
- **Women in the electronic cards:** the corpus names none for house, electro, trance or EDM; fetch more sources.
- **Wrong-belief checks** in user-test scenarios (tester's process suggestion).
