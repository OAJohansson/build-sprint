# Review feedback

Status: `open` · `fixing` · `fixed` · `parked` · `won't do`

| # | Type | Feedback | Status |
| --- | --- | --- | --- |
| 1 | Critic, built app | Resting underline on the first neighbour ("German Idealism" desktop, "Romanticism" phone) makes one school look pre-selected; show only on hover or keyboard focus | fixed |
| 2 | Critic, built app | Absurdism and Phenomenology dots and threads tangle on the main screen (also in the approved design) | fixed |
| 3 | Critic, built app | "Classical Greek" label hangs outside the globe near the screen edge; flip it inside | fixed |
| 4 | Critic, built app | "N" badge bottom-left covers text on the phone (Next.js dev indicator; confirm it's absent in production) | open |
| 5 | Critic, built app | Faint banding in the dark background near the top; check on a real screen | fixed |
| 6 | Critic, built app | Numerals in "4 schools on 4 days" render thinner than the words | fixed |
| 7 | User test F1 (major) | Overview has no era cue; shape appears only after a click | open: hover lights a school's threads now; era cues to the gate |
| 8 | User test F2 (major) | Link reasons, description, reacted-against text never shown | fixed |
| 9 | User test F3 | "pushed back" vs "pushed against" ambiguous | fixed |
| 10 | User test F4 | Busy schools light 6–8 neighbours | parked, gate question |
| 11 | User test F5 | "Your thread" suggests nothing next | parked, gate question (tests the hop bet) |
| 12 | User test F6 | Esc steps back one level, R6 says overview | won't do: stepwise Esc kept, R6 reworded (T20) |
| 13 | User test F7 | Thinker in two schools: no "Also in" link | fixed |
| 14 | User test F8 | Phone targets under 44 px | fixed |
| 15 | User test, R2 | Feminist Philosophy: 2 themes without thinkers; one Utilitarianism theme is 1 sentence | fixed |
| 16 | Owner, own use (25 Nov) | Picking a school gets busy: every unrelated school stays labelled. Show only the school and its direct neighbours, hide the rest | fixed (L23), on branch |
| 17 | Owner, own use | You can study a thinker but not a whole school; is a "study this school" prompt worth having? | open |
| 18 | Owner, own use | The school card isn't easy to read; headings look smaller than the body. Confirmed: section headings are 13.5 px grey, body 14.5–15.5 px, so the card has no clear hierarchy | open |
| 19 | Owner, own use | No way to see where information comes from; every item needs a visible source from trusted references (the sources exist in the data, the UI doesn't show them) | open |
| 20 | Owner, own use | The card is too sparse (one sentence per theme, about 5 minutes to read all). Aim for closer to a Wikipedia article on the school, still easy to navigate, from several reliable sources, all referenced | open |
| 21 | Owner, own use | First open: "what am I supposed to do with this?" Some light guidance, keeping it simple | open |
| 22 | Owner, own use | "Your thread" records every click, so it's unclear what value it adds; rethink it | parked (backlog, owner's call) |
| 23 | Owner, own use | "Built on", "pushed against" and "grew from it" are unclear: does "built on" over Marxism mean Marxism built on Critical Theory? | fixed (T26), on branch |
| 24 | Owner, pilot review (26 Nov) | The Existentialism pilot gives a good overview. It's missing the part they care about most: how to apply the ideas to your own life, School of Life style, grounded in real sources rather than invented advice | open, sourcing question to the owner |
| 25 | Owner, pilot review | Footnote numbers piling up at the end of paragraphs look messy. Keep every reference, but show them lightly (for example, one small mark that reveals the sources on hover or tap) | open, goes into the card design |
| 26 | Owner, pilot review (26 Nov) | The text assumes prior reading: terms like "the view from nowhere" are name-dropped without explanation. Write for someone new to philosophy: explain every term at its first use | fixing (T27) |
| 27 | Owner, pilot review | Some sentences list several things and feel dense; use bullet lists for those, and make the whole draft lighter to read | fixing (T27) |
| 28 | Owner idea (26 Nov) | Inside a school, show its key ideas visually as well, so you get a sense of how big it is and what themes and questions it holds. A mind map or a dashboard? Are six themes too few? | open, discussing; folds into the card design. Owner (26 Nov): all three kinds of size matter: how much there is to learn (ideas, questions, time), how far it reaches (when and where it sits), and how much room is inside it (thinkers, how far apart). The product's job is a learning framework: a skeleton of a subject before the details, to hang new learning on. Asked for research on the learning theory, then an MVP cut. Decided L26: skeleton only first |
| 29 | Owner, round 3 review (26 Nov) | Prefers A1 over A3: the product is a thread of ideas, and A1 zooms into the ball of thread, so it feels more immersive. Asked why the critic preferred A3. None of the B panels speak to them (B1 maybe); hard to judge the interaction from stills | A1 decided (L28); new panel round running |
| 30 | Owner, P7 review (27 Nov) | Show the idea's title again on the right when an idea is picked: seeing it again helps recall | done: title above the summary, summary a step smaller |
| 31 | Owner, canvas (27 Nov) | Keep every globe label inside the globe (the sketch has Classical Greek outside the rim); without messing with the layout | planned for the build: make the rim rule near-hard in `placeLabels`, check all 23 views. The live app has the same issue (Rationalism ~40px out with Existentialism focused) |
| 32 | Owner, canvas (27 Nov) | The brass threads in the open knot pull the eye too much. Keep the lines, but more subtle; show 3 options | done: B quiet bone (L31) |
| 33 | Owner, canvas (27 Nov) | The overview facts (ideas, thinkers, works, dates, places) feel clustered; divide them up and present them more cleanly | done: facts 2 (L32) |
| 34 | Owner, skeleton try-out (27 Nov) | The school card's headings ("It asks", "Themes", "Thinkers") are smaller than the text under them; follow best practice so headings lead | done (T34) |
| 35 | Owner, skeleton try-out | The card's lists (themes, thinkers) have no bullets or numbers; decide what makes them easiest to scan without stealing focus | done (T34) |
| 36 | Owner, skeleton try-out | Font sizes on the card are inconsistent (the questions are much bigger than the themes); one clear type scale | done (T34) |
| 37 | Owner, skeleton try-out | "Your thread" as it is adds little: the globe's visited marks already show where you've been. Rethink its value: progress. A school is "in progress" once started and "done" only after reading all its articles; later, quizzes started and finished | built (L34–L36), in review |
| 38 | Owner, skeleton try-out | A small menu bar: Your thread goes there, and later other things (switching knowledge fields) | built (L34–L36), in review |
| 39 | Owner, skeleton try-out | Further reading: the "study this in Claude" prompt has disappeared. Bring it back, or link to further reading instead? Which is better? | built (L34–L36), in review |
| 40 | Owner idea (27 Nov) | Expand beyond philosophy: a music globe (all genres, with house inside), switched from the menu. Longer term, make it public and maybe paid; start thinking about where the value is | open, product strategy; backlog |
| 41 | Owner idea (27 Nov) | "Where did it all start?" The globe shows no path. Add a second mode to switch between the globe and a timeline: it starts with ancient philosophy and Socrates and builds from there | built (L37), in review |
| 42 | Owner idea (27 Nov) | Cover more than Western philosophy: Eastern traditions such as Buddhism and Hinduism (the owner is in Cambodia, immersed in both). After the first batch of feedback | first 4 built (L40), in review |
| 43 | Owner, phase 3 review (27 Nov) | The globe looks busy now; you can't easily tell ancient from modern or East from West. Explore a design where schools are grouped by theme or tradition on the globe (it might get too busy) | built in phase 5: spin globe with eras and genre groups |
| 44 | Owner, phase 3 review | Your thread should move into its own place, not sit next to Globe and Timeline; the whole card needs a redesign, including the wording ("3 of 27 schools begun", "started") | built in phase 5: Your thread as daily recall (PR 113) |
| 45 | Owner, phase 3 review | Likes the timeline: it helps place the schools. Unsure about the hover links: they look messy | open, next phase |
| 46 | Owner, phase 3 review | Still wants a proper menu (beyond the three items in the bar) | built in phase 5: side menu (M1 Shelves) |
| 47 | Owner, phase 3 review | "A good first MVP"; needs a proper sit-down test of the whole thing, then a planning session for the next phase | noted |
| 48 | Owner, phase 4 review (27 Nov) | Pop and indie are missing from the music map; "what else have we forgotten?" Root cause: the genre list (L45) was picked by the PM and never checked against an outside reference; every eval graded the cards, none graded the list | fixed in phase 4 (16 genres) and phase 5 (20 more); M8 added |
| 49 | Owner, phase 4 review (27 Nov) | Check philosophy the same way: did we miss any big schools, do we cover all the main ones? Same independent coverage check against outside references (M8) | open, next philosophy phase |
| 50 | Owner, phase 5 review (22 Dec) | "A good first MVP. There are a lot of things we need to fix": wrap up, then a new iteration | open: collect the owner's list at the next kickoff |

## Your thread (numbered Y to stay clear of the main session)

| # | Source | Finding | Status |
|---|---|---|---|
| Y1 | User test 12 Dec F1 | "Next from here" shows the answer under an unrevealed question | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y2 | User test F2 | No nudge on the map; the menu entry says nothing is due | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y3 | User test F3 | A just-kept school shows under Fading the next day with its next question | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y4 | User test F4 | A first ask shows under Fading | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y5 | User test F5, critic r3 gap 3 | "asks again next time" / "back tomorrow" on waiting rows | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y6 | User test F6 | Menu subtitle names one topic | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y7 | User test F7, critic gap 4 | Folds can't close; fold row tap area; kept rows lack a topic word | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y8 | User test F8 | Ambiguous music names ("Hardcore") | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y9 | User test F9 | 6 px sideways overflow on phone | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y10 | User test F10 | No closing line after today's two | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y11 | Critic r3 gap 1 | Laptop: the open thread covers the globe's right side; left third empty | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y12 | Critic r3 gap 2 | Scrolled text collides with the fixed title (no top edge) | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y13 | Critic r3 gap 5 | Empty-state thread runs into the card's bottom edge | fixed (89264c1), confirmed by the 12 Dec re-test |
| Y14 | User test value | A "This week you recalled …" line as progress over time | backlog |
| Y15 | Re-test N1 | Tomorrow's promise breaks; the Fading school is never asked | fixed (73046ef), confirmed by re-test 3 and critic r5 |
| Y16 | Re-test N2 | After Got it the row reads like Partly ("back tomorrow") | fixed (73046ef), confirmed by re-test 3 and critic r5 |
| Y17 | Re-test N3, critic r4 gaps 1–3 | Group order jumps; "Not asked yet" label above a live question; faint knot on a first ask | fixed (73046ef), confirmed by re-test 3 and critic r5 |
| Y18 | Re-test N4 | Map line touches an open card on laptop | fixed (73046ef), confirmed by re-test 3 and critic r5 |
| Y19 | Re-test N5 | "Show fewer" only at the bottom | fixed (73046ef), confirmed by re-test 3 and critic r5 |
| Y20 | Critic r4 gaps 4, 6 | Field sublines back on every kept row; a second brass dot in the menu | fixed (73046ef), confirmed by re-test 3 and critic r5 |
| Y21 | Re-test 3 M1, critic r5 gap 2 | Promised-tomorrow row says "in 5 days"; "this one again" wording | fixed (ee4b09a) |
| Y22 | Re-test 3 M2 | Partly gives the same gap as Got it | fixed (ee4b09a) |
| Y23 | Re-test 3 M3 | "moved to Fading" when already there | fixed (ee4b09a) |
| Y24 | Re-test 3 M4, critic r5 gap 3 | Topic word wraps alone after its dot on phone | fixed (ee4b09a) |
| Y25 | Critic r5 gap 1 | "Fading" label on the question right above the Fading heading | fixed (ee4b09a) |
| Y26 | Bank grade 3 (fix A) | 17 questions on Baroque, Classical period, Romantic, 20th-century classical and Regional Mexican drop card titles into sentences ("What grew out of Baroque?") | fixed (a0a1698, 47b7660), re-grade passed |
| Y27 | Bank grade 3 (fix B) | "Trap (with drill)" and "Psychedelic rock (with prog)" who questions use the short name, but the answers include drill and prog artists | fixed (a0a1698, 47b7660), re-grade passed |
| Y28 | Bank grade 3 (content) | Classical period "Bursting the frame" recall line misses the point; Deep house "Deep and jacking both" has no subject when asked alone | fixed (a0a1698, 47b7660), re-grade passed |
| Y29 | Critic r6 gap 1 | "partly", "not yet" and "one more tomorrow" rows not in any screenshot | captured 15 Dec; critic: 10/10 holds, two copy tweaks (Y30) |
| Y30 | Critic r6 captures | "not yet · one more tomorrow" vs "asks again tomorrow" one row apart; the closing line names one school when two are due tomorrow | fixed (7fe3410) |
