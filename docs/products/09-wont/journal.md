# Journey

What happened, what was decided and why. Newest last.

## To carry over

- Long creative loops need a stop line per step (one output, one decision, "done when"); nine character rounds ran with no exit until the owner asked for a plan (for docs/learnings.md).

For the shared pages (knowledge bank, problems, learnings, process changes), written once at wrap-up (AGENTS.md).

- `docs/learnings.md` (process): a design critic's score is not the owner's taste. Wonty's character went 7 → 8 → 9 on the critic while the owner liked it less each round (L47). For taste work like a mascot, show the owner every round; use the critic for craft gaps only.
- `docs/knowledge-bank.md` (customer insight / product strategy): the habit-science basics from
  `research.md`: if-then plans (Gollwitzer), automaticity takes ~2 months (Lally, Singh), the
  what-the-hell / abstinence-violation effect, reminders vs cues (Stawarz), why streaks backfire
  (Silverman & Barasch), "ask about past behaviour" (The Mom Test), job to be done (Christensen).
- `docs/knowledge-bank.md` (design and UX / product strategy): distinctive brand assets (Byron
  Sharp, *How Brands Grow*) and "only-ness" (Marty Neumeier, *Zag*); a character sheet / mark
  tested at 29 px before it becomes an illustration system.
- `docs/learnings.md` process changelog: the design critic scored flat (6/10 × 3) because it
  judged against requirements it never saw (rolling number, week strip). Try: give the critic the
  pack's non-negotiables as words alongside the aesthetic, or score only what's negotiable.
- `docs/learnings.md` process changelog: running a deep-research step (5 parallel researchers and
  a report writer) before writing a Founder kickoff pack.

## 24 Oct: kickoff conversation

- **Parallel work.** The Six AM Founder session runs in its own worktree; Wont started in
  `.claude/worktrees/09-habits` on branch `09-habits`, cut from the latest `origin/main`. No
  shared app files; shared pages wait for wrap-up.
- **Deep research first.** The owner asked for evidence before features. Five researchers
  (frameworks, forming habits, breaking habits and lapses, digital interventions, app landscape)
  and one report writer: `research.md`, notes in `research/`. Headline: design the comeback,
  not the streak.
- **Problem before solution.** Asked which habits, then what happened last time (The Mom Test:
  past behaviour, not intentions). Owner's habits: wake and go to bed early, read 10 pages, write
  a journal entry or short story, stop nicotine pouches, stop self-doubt. Sleep has been a
  constant battle: without a morning commitment they sleep in and then feel bad. They are on day 5
  of 7am wake-ups and quit pouches on 23 Oct, so the app is needed now.
- **Self-doubt** is a thought pattern, not a behaviour; suppression rebounds. Left out of the MVP
  (backlog).
- **Owner's MVP sketch, tested against the research.** Kept: a written commitment to myself
  (shaped as an if-then plan), a SMART daily goal, one-tap tracking, a gentle message after a
  miss. Cut: notifications (morning motivation fades by ~week 4 and the phone becomes the cue;
  evening log reminder also dropped for the MVP, so no backend). The comeback message shows in
  the app the next time it opens instead of by email.
- **Intro animation kept as a learning goal** (the owner has never built animation). Scoped: about
  15–20 s, skippable, once at first launch, three messages from the research (about two months
  not 21 days; tie it to something you already do; missing a day doesn't reset you).
- **Stop habits in the MVP** (owner, against Claude's recommendation to start with build habits
  only): the owner quit pouches yesterday and needs it now. Mechanics from the research: clean days
  counted (not reset to zero), slips logged with size, urges logged with "ride it out".
- **Name: Wont** (an old word for habit, "as is my wont"), picked from a creative round; Loop
  is taken by Loop Habit Tracker.
- **Kickoff pack finished** (owner): one-day appetite; feel "a drawing board with big cards, not a
  checkbox list", with six app screenshots as references (cards and colour taken, streaks and
  trophies left out).
- **Design stays with the owner** (owner, for this and every future product): Founder mode had the
  PM pick the design. Changed so the owner shortlists 3 of 8–10 sketches on a contact sheet and
  picks 1 of the 3 built prototypes. Process change made at once in the playbook, `AGENTS.md`,
  decision 0026 and the designer agent (a session whose task is a process change edits shared
  pages directly).
- **Contact sheet, 10 directions** for the board (`design/contact-sheet.html`): 01 Ink zigzag, 02
  Pairs on a tray, 03 Rising tide, 04 Masonry wall (seeds); 05 Bold slabs, 06 Soft fill
  (references); 07 Drafting table, 08 Poster wall (far away); 09 Seed packets, 10 A hand of cards
  (sound wrong). Waiting for the owner's shortlist of three.
- **Contact sheet 1 rejected** (owner): "no brand consistency", hard to scan, Bold slabs gives a
  headache. Kept 09 Seed packets (cute) and 06 Soft fill (colour, simple layout) to iterate; the
  week calendar moves out of the cards into one strip at the top. Asked for 8 new directions:
  coherent, simple to scan, nice to look at. Feedback 1–6. Lesson: the first sheet optimised for
  difference; the owner judges coherence first.
- **Contact sheet 2** (owner): Terracotta is the favourite, kept as is. Soft fill's colour mix
  doesn't work (same-colour pairs, then green, then purple pairs): try even colours. Seed packets
  again as one card per line. Moon phases out. Asked for seven more new directions. Taste so far:
  one column, calm, one hue family, warm; not dark, not mixed pastels.
- **Shortlist** (owner, after sheet 3): changed their mind back to sheet 2's Jars, all cards one per
  line like its nicotine card. Three variants of that one layout: jars with marbles, wontons (a
  pun on the name), and the seed sprout. Built straight as the three prototypes to save a round.
- **Prototype critic round 1** (design-critic, screenshots only): Wontons 6/10, Jars 5/10, Seed
  sprout 4/10. Shared gaps: a kept card looks like an open one (only a text line changes); the big
  "6 of last 7" outshines the habit name; the pink comeback box reads as a soft failure state with
  coach-bot copy; the slip is the loudest colour on screen. Critic's calls that clash with the
  pack (owner decides): drop the rolling number (R6, P6) and the week strip (owner's request).
- **Pick: Wontons** (owner). Asked for wontons that look more like wontons, and prototypes of
  the other features. Define loop next on a copy beside the pick.
- **Critic round 2** (Wontons v2): 6/10, flat (v1 also 6). Its top asks clash with the pack:
  cut the anchor sentence (P1, the strongest evidence) and drop the steamer (owner's pick).
  Valid and in-pack: steamer too small to read progress; week dots all look the same; stop card
  "loses" colour after a slip; slip/urge links too small. Score not rising after two rounds, so
  stopped and shown to the owner (design-session rule).
- **Wonton style sheet** (owner): the wonton is the whole design, so a separate exercise of 10
  wonton styles (cute, cartoon/anime, playing with colour and shape). v1's wontons preferred over
  v2's "realistic" ones.
- **Wonton sheet 1 rejected** (owner): too childish; adults should want to use it, still cute.
  Reframed as an icon exercise: design the mark first, then use it for the wontons. Sheet 1 kept
  (`design/wonton-sheet.html`).
- **Mark shortlist** (owner): Calm face (loves it, worried it reads as Headspace), Riso, Enamel
  pin (colours). Brand pros/cons given in chat; designer exploring 4 differentiated Calm faces
  (one in riso), 2 Riso refinements, 4 enamel colourways (`design/mark-sheet.html`).
- **Mark chosen** (owner): Dough on ink with closed content eyes; a winking version marks a
  comeback ("a bit of extra motivation"). Board to be rebuilt around it.
- **Critic round 3** (v3 on the mark): 6/10 again. Flat since round 1 because its top asks keep
  removing pack requirements (the rolling number R6, the week strip the owner asked for, status
  lines). In-pack gaps taken for round 4, the last allowed: the slip state's grey reads as
  disabled; the dashed seat shows every day; the steamer deserves more width; duplicate date;
  "Log a slip" is system copy. Then on to the other screens.
- **Critic round 4** (last allowed): 6/10. Loop stopped at the cap; four flat rounds. Remaining
  in-pack gap for the build: centre the steamer vertically in the card, add a press tint. The
  rest again asks to remove pack requirements (numbers, anchors, week strip, comeback copy).
- **Other screens prototyped** in the v3 system: intro (18 s, three scenes), new habit, new stop
  habit, slip and urge. Shown to the owner in one batch.
- **Header contrast** (owner): the ink band is too harsh against the cream; asked why it passed
  the critic. It didn't: the critic flagged the dark block in rounds 3 and 4 ("heaviest thing on
  screen") and the PM kept it, because the band came from the PM's own brief (echo the icon's
  ink). PM's miss: it should have gone to the owner or been dropped. Also: the owner read the
  icon's warm near-black (#2a2420) as purple. Comparing no band / soft band / softened plum /
  plum type, and the icon in ink vs plum.
- **Header and icon decided** (owner): Dough on ink stays; no dark band, ink only for type, week
  strip on a soft dough card. Design closed; the engineer builds the real app from the
  prototypes.
- **Real app built** (engineer): board, intro, new habit, new stop habit, habit page (edit,
  delete, re-log yesterday, history), slip sheet, ride-out, manifest; prototypes promoted and
  deleted; all copy in `src/lib/copy.ts`. 31 tests, lint and build pass. T14–T18.
- **Fix pass** (engineer) on all three graders: blocker button, F2 root cause (`hadSlip` read any
  day in the missed run; now the named day's own log, plus a test), anchors stored as typed, no
  re-casing of user text, contrast worst 4.92:1, copy and board polish, accessibility minors.
  32 tests. Re-check by graders next.
- **Critic after fixes:** 6/10 (fifth time). Eval bar ≥ 9: not met. Its asks are still mostly to
  remove pack requirements (numbers, anchors, comeback line, week strip); new valid points: the
  anchor clamp ends in "…" on cards; "Tap when kept" repeated on every card.
- **Preview link (ops):** created the Vercel project `wont` without a GitHub link (so pushes to
  main by other sessions don't try to build an app that isn't on main yet) and deployed the
  branch from the CLI. Mistake: the first CLI deploy of a new project went to Production, so
  https://wont-peach.vercel.app is public before the owner's review. Nothing is merged; the
  data is local to each phone. At ship, `pnpm ship 09-wont` links GitHub and redeploys main.
  Lesson: pass `--target preview` (or create via `pnpm ship`) for a project's first deploy.
- **Re-check** (user-tester): all five scenarios and R1–R8 pass; F2 verified gone in the
  no-reload path. New major N1: the comeback message showed once per run, so a return after a
  longer absence (opened mid-run) got nothing. Fixed in pass 2 (L26, supersedes L14) with three
  unit tests, plus the slip next step, "Saved" at the button, required-field notes, two-day
  naming, Skip width, title capitalised for display. 34 tests.
- **Targeted re-check** (user-tester): N1 and rows 37–40 pass; new N8 double tap made duplicate
  habits, fixed with a ref guard in the shared submit hook. Preview redeployed; eval report
  written. Waiting for the owner's final review.
- **Merged main** (Six AM's wrap-up and decision 0028, Founder v2). Conflict on who picks the
  final design: the owner chose 0028 otherwise, but the final pick of the 3 is theirs (0028
  amended, playbook, AGENTS.md, designer agent).
- **Shipped** (owner's yes): PR #80 merged after green `checks`; Vercel project linked to GitHub;
  `pnpm ship 09-wont` deployed main to production at https://wont-peach.vercel.app (replacing
  the accidental first build).

## 25 Oct: wrap-up

- Success check written (outcome not measurable yet; four-week check on 21 Nov), retro with the
  decision-log review, interview story, card shipped. Carried over: knowledge bank (a new
  Behaviour change subsection, a grader entry, quiz), learnings (09 Wont and three process
  changes), problems (Wont, self-doubt), to-do.

## 26 Oct: v1.1, sync (Founder phase)

- **Problem (owner):** the laptop has the real history since 24 Oct; on the phone Wont is empty,
  because everything is in one browser's localStorage. Owner's call (L27): sync through the
  shared Supabase project with an access code, like Selvedge.
- Branch reset to the latest `origin/main`. Kickoff addendum `kickoff-v1.1-sync.md`: MVP, stop
  line, riskiest assumption (no data lost on first sync) and checks S1–S8.
- Merge rule (L28) and storage shape (L29) decided inside the pack's appetite.
- **Ops (pre-approved by 0028, logged here):** additive migration `wont_docs` on the shared
  Supabase project (crossfit-log): one table, RLS on, no policies; nothing else touched. Wont's
  own `ACCESS_CODE` and `SANDBOX_ACCESS_CODE` generated into the root `.env.secrets.local` under
  `[09-wont]` (env keys are ops); `.env.example` + `pnpm env-bootstrap 09-wont`. The owner's code
  is in that file when they connect their devices.
- **Built:** `src/lib/sync.ts` (pure: stamp changes, merge, read a document) with 13 unit tests
  (first connect, empty phone, offline on both devices, undo, delete, midnight); server routes
  `/api/access` (cookie, Selvedge/Magpie pattern) and `/api/sync` (merge + revision-checked save);
  `src/lib/sync-client.ts` (background sync on open, focus, online, every minute, 0.8 s after a
  tap); Sync screen and footer link (T23). `migrate` moved to its own module so the server shares
  it. 47 tests, build and lint green. Day logic, copy and design otherwise unchanged.
- **Graders:** user-tester on V1–V5 (plan.md, v1.1 section) with the sandbox code; design critic
  on the Sync screen.
- **Grader results:** user test V1, V2, V3, V5 pass, V4 struggle (offline reload / cold open
  shows the browser's error page; data safe). Every habit-day equal on laptop, phone and server;
  0 secrets in 355 responses (`report-2026-10-26-sync.md`). Critic 6.5/10 on the Sync screen
  (feedback 43).
- **Fixes:** offline shell (L30), comeback seen per device (L31), critic's naming and copy
  (T24), offline footer as text (T25), stop confirmation, a unit test for the grader's
  unreproduced "seeded laptop + server-only tap" (passes). 48 tests green. Re-check on the preview
  deploy, so the service worker runs in a real production build.
- **Re-check** on a local production build (previews are behind Vercel's login): every bar
  passes, including offline reload and cold open. Critic round 2: 7.5/10; copy fixed (T26),
  rounds stopped. Eval report `eval-report-v1.1-sync.md`.
- **Ops:** Wont's four env keys set on Vercel (production and preview) with the same API calls as
  `pnpm ship` (its `--preview` path skips env). Sandbox reset after each grader run.
- **PR** https://github.com/OAJohansson/build-sprint/pull/93 (checks green, main merged in),
  preview https://wont-1ndheg7ka-mimirswell.vercel.app. Waiting for the owner's final review and
  merge yes. Note for the review: the laptop's real history lives on the production origin
  (wont-peach.vercel.app), so the real first connect happens after the merge; the preview starts
  empty and, with the owner's code, writes the owner's real document.

## 26 Oct: v1.1 sync live

- PR #93 merged; sync live on wont-peach.vercel.app. The owner did the real first connect
  (laptop, then phone) and confirmed it works. Phase closed; more Wont work later from the backlog.
- Lesson: the kickoff's "one device, no backend" was decided without asking which devices the
  owner uses (Selvedge had the same lesson). The kickoff template now asks.

## 28 Nov: v2 idea, Wonty

- **The idea.** The owner wants to turn Wont into a product people might pay for, Finch-style but
  with the wonton, published on Google Play: mainly to learn building, publishing and finding
  users. Claude's critique: crowded category, so lead with Wont's own bet (a miss is a comeback);
  start distribution early; pricing last; Expo over Kotlin; don't polish the web app first, reuse
  its `src/lib` logic. Most of the research the owner asked for already exists in `research.md`.
- **The character.** From the owner's cousin Oli: honest that it's hard, sure you can do it,
  curious about setbacks. Mapped to evidence: self-compassion after a slip (P7), if-then plans
  after a miss (P1), fresh start at New Year (P17); growth mindset kept as voice, not as a feature
  (weak intervention evidence). Rule: effort grows Wonty's world, misses never take anything away.
  The owner's first draft of the morning-after line was warm but missed belief and learning;
  copy deferred to design.
- **Decisions:** Streamlined mode (L32), name Wonty (L33), domain and email (L34), own
  infrastructure (L35). Setup done by the owner with Claude's steps: `wonty.app` at Cloudflare,
  Email Routing `hello@` and catch-all to the Wonty Gmail (DNS checked: Cloudflare MX and SPF).
- **Draft kickoff** `kickoff-v2-wonty.md` with the setup recommendations; the gate questions go to
  the owner one at a time. Finch/Habitica teardown and a trademark check are running.
- **Finch walkthrough** (56 screens, `research/finch-walkthrough.md`). Owner: cute, alive (cards,
  animation, haptics) but game-like, "for kids", bloated. Claude: an engagement product rather than
  a scam; the line for Wonty is that the reward serves the habit, not the app.
- **New pillar (owner):** education woven in. Wonty should feel adult and teach what behaviour change
  takes, story-led and visual, at the moment it matters, plus patterns from the user's own log. Added
  to the draft MVP; the feel sentence now says "adult voice". Audience question reopened with a
  readers option, since the education angle suits people who've read about habits.
- **Gate Q1 decided (L36):** first audience is habit-book readers. Owner's framing: Instagram posts
  teach one small piece of behaviour change and one thing to try; Wonty takes the reading into
  practice and reminds you of what you read. Note: lessons in Wonty's own words from the research,
  never the book's text, and no implied link to any author.
- **Gate Q2 decided (L37):** closed test by 1 Jan. Owner travels until 7 Dec, then works full time
  5–6 h a day, more if it looks viable. Before 7 Dec: phone-friendly owner steps only (say-it test,
  Play Console sign-up for its identity check, the design pick from screenshots).
- **Owner's MVP list (gate Q3 in progress):** onboarding with tailored suggestions, yearly goals
  tied to habits, build vs quit habits, Wonty reacting to every log and miss, setback learning,
  insights, education as a thread, a growing world with animation and haptics, notifications
  (owner: important), accounts. Claude mapped each to research and added gaps in `mvp-v2.md`
  (weekly look-back P2, starter areas, pause/archive, soft 3-habit limit). Scope flagged: fits
  1 Jan only as a thin slice of each.
- **Gate Q3–Q4 decided (L38):** thin slice of each, per `mvp-v2.md`; one daily notification.
- **Gate Q5 decided (L39, L40):** accounts from the start (Google or email code, at the end of onboarding); code in its own repo `wonty`, docs stay here. Rest of the setup table accepted.
- **29 Nov, ideas logged (backlog):** personal-development habits grounded in philosophy, meditation and Buddhism for the suggestions (link to 11 Meander); mine the owner's saved Instagram posts once exported.
- **29 Nov, owner's review ideas:** Sunday weekly reflection (went well, better, bring into next week, room for a new habit) folded into the MVP's weekly look-back; monthly review and graduating a changed habit (celebrate, stop tracking, re-check monthly, bring back if it slips) proposed for right after the closed test, since habits take ~2 months to become automatic.
- **10 Dec, back after two weeks:** status check. Nothing designed or built since 29 Nov; the design session card was never started. With 3 weeks and Christmas left to 1 Jan, Claude recommended moving the closed test; the owner agreed (L42): closed test about 15 Jan, public launch about mid-February. Next: the design phase (about 10 directions, owner picks 3, then the final one, then the canvas sign-off, including the graduation moment); owner starts the Play Console sign-up now, since its identity check is the slow step.
- **10 Dec, design system first (L43):** owner wants to agree a design system (components, palette, type, logo) before screens, starting from what Wont already has, then decide whether to elevate it, with Finch and Duolingo as inspiration. Claude built v0 from `apps/09-wont` (exact values: 18 colours, 11 type styles, 6 spacing steps, 6 radii, 9 components, the mark, icon and steamer) as a Design System artifact (https://claude.ai/artifact/7Fk6Duax5tbUfPL5hK84z4); working files in `design/system-v0/`. Claude's read: calm and tasteful but quiet for a character app; the wonton is a mark, not yet a companion. Recommended order (pending the owner's yes): character and logo first, then 3–4 style tiles of whole directions for the owner to pick, then tokens and ~10 core components, proven on two real screens before the canvas sign-off.
- **10 Dec, design order agreed (L43):** owner said yes: (1) Wonty character sheet and logo, (2) 3–4 style tiles for the owner to pick, (3) tokens and ~10 core components in that direction, (4) proven on two real screens (home, comeback after a miss), then the canvas sign-off. Owner asked for the Play Console sign-up steps first; given in chat (personal account, ID check, 12 testers for 14 days before production).
- **11 Dec, Play Console and mood board (L44):** owner set up the Play Console account (experience answer drafted together; website left as LinkedIn or portfolio for now, wonty.app with a privacy policy needed before the closed test). Owner asked to step back from v0: keep the palette as a candidate, rethink the wonton, drop the habit cards and fields. Claude revised the order: brand brief and mood board → character and logo (about 10 directions, owner picks 3 then 1) → 3 style tiles → key screens on the canvas, with components drawn out of the screens → lock the system. Owner saved 26 Instagram screenshots; two strong groups (storybook watercolour, deadpan doodle characters), summed up in `design/moodboard.md`. Owner picked a blend of both (L44). Next: the designer drafts about 10 character directions.
- **11 Dec, character round 1 (L45):** the designer drew ten rough Wonty directions (neutral, after a miss, icon at 512 and 48 px). Claude's read: 2 matches the blend best, 10 has the most personality but a weak 48 px icon, 4 is the strongest icon but the least character; 3 and 9 weakest. Owner picked 2, 4 and 10. Next: develop the three (poses, logo lockup, icon), critic scores, owner picks the final one.
- **11 Dec, character round 2 scored:** designer developed 2, 4 and 10 into sheets (six beats, lockups, icons on a mock home screen, paper and ink). Critic (screenshots only): 2 Doing His Best 7/10 (best feel; silhouette not clearly a dumpling, icon a different drawing), 4 The Dot 7/10 (best icon, the twist top reads "dumpling" at 32 px; generic face, cannot leave its tile), 10 Sketchbook 6/10 (best voice; not a wonton, no warmth, weak icon). Critic across all three: 2 has the character, 4 the icon, 10 the voice. Claude recommends 2 as the base with 4's twist top and icon approach and 10's self-labelling notes; owner to pick.
- **11 Dec, final character direction (L46):** owner chose 2 with 4 and 10 mixed in; loves 10 Sketchbook (funny, a real voice, good icon) and finds 2 cute but maybe a bit childish. Earlier rounds kept in git to come back to. Round 3 brief: 2's character, 4's twist top, 10's line and notes, less cute.
- **12 Dec, character rounds 3 and 4:** merged Wonty (L46) scored 8/10 in round 3 (one consistent character for the first time, but read as an onion; "lopsided" not drawn). Round 4 (wider slumped body, pleats, uneven leaning ruffle, sagging shoulder, no smile anywhere) scored 9/10: clearly a dumpling, closer to a purse or soup dumpling than a folded-corner wonton. Open craft gaps: icon too small at 48/32 px and ruffle clots, urge arms read as a band, graduation ribbon reads as a belt, kept-a-promise too close to neutral. Critic: the score has nearly stopped moving; one tight pass on the icon and those poses before the canvas. Shown to the owner.
- **12 Dec, owner veto of rounds 3–4 (L47):** the critic scored round 4 at 9/10 for reading as a dumpling, but the owner disliked it (a ball sack, lost the deadpan cuteness) and preferred round 2's Doing His Best with its subtle punk stitch. Lesson: the critic optimised "reads as a wonton" while the owner's taste was about charm; show the owner each round instead of polishing several rounds on critic scores alone. Next: one neutral pose, about 6 small variations of the head detail.
- **12 Dec, character rounds 5 and 6:** round 5 (six small head details on round 2's Doing His Best) rejected by the owner: the stitch is still best but does not say dumpling. Round 6, neutral only, two tracks: Sketchbook with Doing His Best's warmth (3 versions) and Doing His Best with a bigger crimp as "a dumpling hat" (4 versions: crown, pleated mohawk, wrapper cap, gyoza edge). Shown to the owner.
- **12 Dec, round 7, in-context test:** owner rejected the dumpling hats; finalists are round 2's Doing His Best and v6 #1 Sketchbook coloured in. No "this is the one" yet, so Claude laid out next steps (in context, people check, a fresh Fable round, a real illustrator for the final art) and recommended in-context first. Both finalists shown on a home screen, the comeback screen and a notification.
- **12 Dec, round 8 with Fable:** in context the owner found Sketchbook "more like an apple than a wonton" and leaned to Doing His Best, still unconvinced. At the owner's request a fresh designer on the Fable model drew 10 options (5 from each finalist), each borrowing a different "spirit of a wonton" idea (pillow body, wrapper-corner arms, pinched in front, sagging dough, in his bowl, folded in half, goldfish tail, wrapped himself, steam, wrapper as a cape). Fable dropped Sketchbook's tuft (the apple stem). Shown to the owner.
- **12 Dec, character picked (L48):** owner picked 5, In his bowl. Next: refine it (icon, the bowl's look, him in and out of the bowl, in context), then expressions, logo and the style tiles.
- **15 Dec, round 9, the bowl:** Fable (resumed after a usage-limit stop) drew four bowls for Wonty (A rice bowl with blue band, B deep noodle bowl, C shallow bowl with soup and spoon, D footed bowl with waves), the icons, him out of the bowl, and the comeback screen. Fable's pick: A. Shown to the owner.
- **15 Dec, bowl picked (L49):** owner picked A, the rice bowl. The blue band works, but its colour stays TBC until the app's primary colour is chosen, so the bowl can tie back to the palette. Next: Fable refines A (bigger face in the icon by cropping the bowl bottom, redrawn climbing-out pose, bowl at the right size next to him).
- **15 Dec, round 10, refining bowl A:** Fable made the band colour one swappable value (blue plus ink, tan, matcha and steamer edge from the palette), tried three icon crops (v9 whole bowl, "Snug" with the foot cropped and the face ~30% bigger, "Peeking" with the bowl running off the tile and the face ~60% bigger) on paper and ink tiles, and redrew standing beside a full-size bowl and sitting on the rim. Weak spots: the dark tile needs its own drawing, not a recolour; Peeking stops reading as a bowl; Snug sits close to Android's circle mask; tan and steamer edge blur into his dough. Shown to the owner.
- **15 Dec, icon crop picked (L50):** owner picked Snug. Next: Fable draws the expressions (neutral plus the app's key moments) and redraws the climbing-out pose.
- **15 Dec, round 11, expressions:** Fable drew six beats (neutral, kept a promise, after a miss, riding out an urge, graduation, rest day), changing only lids, mouth and one pose or prop each; redrew the climb head-first over the rim; pulled Snug in for Android's circle mask (face ~8% smaller than v10's Snug). Fable's weak spots: "after a miss" reads shy rather than glad to be back; the urge's strain ticks feel cartoonish; the climb reads as falling; several beats need their copy to read. Shown to the owner.
- **17 Dec, bowl isn't the default (L51):** owner liked the icon with the bowl but doesn't want every expression in it: he can stand outside like in graduation, and the six beats may not be the right list. Claude drafted 15 moments from the app's screens (`design/moments.md`), each marked in or out of the bowl, with the comeback as climbing back *into* the bowl. Owner to edit the list before Fable draws.
- **17 Dec, a plan instead of winging it:** owner felt the design work had drifted (design system, then icon, then expressions) and asked for a clear plan to get to screens. Claude wrote `design/plan.md`: close the character with one sheet (expressions drawn only when a screen needs them), three style tiles that also settle the bowl's band colour, the screen list, 4–5 key screens with components drawn out of them, the canvas sign-off, then lock the system. Target: design done about 31 Dec, two weeks before the closed test.
- **17 Dec, a roadmap for the whole project:** owner wants structure so they don't end up in wormholes, and a plan their Chief of Staff project can follow. Claude wrote `roadmap.md` (six stages: discovery, design, build the MVP, closed test, fix, launch, with dates and "done when") plus four habits (a time limit per step, a stage check at the start of each session, a Sunday weekly review, one place), and made it a private artifact page for the owner to share: https://claude.ai/artifact/2LLXfYCiN1D2kD1UF8P37E. Detailed planning session on 18 Dec.
- **17 Dec, parked for the night; agenda for the 18 Dec planning session:** (1) turn the roadmap into the Wonty tracker: tasks per stage with status (to do / doing / done), planned date and owner (owner or Claude), the current task shown on the artifact page, which Claude updates as work moves; (2) replace the stale Wont lines in `docs/todo.md` with one line pointing to the roadmap, and tidy the rest of todo.md; (3) then continue design step 2, the style tiles.
- **22 Dec, planning session opened:** owner wants a fuller feature list before cutting to the MVP, a high quality bar (first impressions matter, no "it's alright" app), a light best-practice process they can explain to others, and the roadmap as the clickable source of truth. Launch date and scope get decided after the feature cut. Claude checked Google's rules: first build must reach review by about 8 Jan to launch about 1–12 Feb (reviews up to 7 days or more each, 14-day test between); the current roadmap leaves these reviews out. Research on PRDs: prototypes now lead, a short written page still carries the problem, scope and success measures (Cagan, SVPG, Apr 2026; Dermontaité, Dec 2026). Proposed flow: jobs → features → one-page PRD → clickable prototype tested with 3–5 people → build → closed test → launch. Eight jobs drafted for the owner to pick the essential ones: (1) start small, (2) do it on a busy day, (3) come back after a miss, (4) get through an urge, (5) see it's working, (6) fix a habit that isn't, (7) remember why, (8) not do it alone.
- **22 Dec, Miro discovery board:** owner made a board (https://miro.com/app/board/uXjVEAEn6Do=/) and asked for a skeleton. Claude added six areas: who it's for, problems, jobs (pick 3 to 5), other apps, features by job (sort into MVP / Later / No), and open questions (core loop, first open, where AI helps, how we'll know). All notes are drafts for the owner to change. The board is for thinking; what's decided moves to the PRD and roadmap. Owner also finds the documentation too spread out (notebook, roadmap, to-dos) and wants one simple place. To settle: `docs/todo.md` on main says users 23 Dec and AI feature the week of 28 Dec, which contradicts `roadmap.md` (closed test about 15 Jan, no AI feature).
- **22 Dec, one home (L52):** owner agreed to one page for Wonty. `roadmap.md` now holds six stages with tasks, `prd.md` is the one-page draft, and `build-home.mjs` turns them and the decision log into `home.html`, live at the roadmap link. `design/plan.md` was folded in; the older kickoff and MVP notes are marked as background. Only discovery has dates (23 Dec, proposed); the rest wait for the feature cut.
- **22 Dec, finding users and pricing added (L53):** owner wants a launch strategy (search, an Instagram account, how to find users) and a pricing approach on the list; free at first, making money later. Claude added tasks across the stages, with the user plan starting in design because the same audience supplies the 12 testers.
- **22 Dec, plan complete:** owner asked for a separate task to build the wonty.app page and whether anything was missing. Claude split the page from the privacy policy and added two gaps: usage numbers and crash reports (the success measures can't be read without them) and Google's app forms. Next: the Miro board.
- **22 Dec, risk log:** owner asked for risks and how to reduce them, especially GDPR and keeping user data safe. Claude wrote `risks.md` (seven at most, reviewed on Sundays) and added a Risks tab to the home page. The data-safety check is part of the sign-in task.
