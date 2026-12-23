# To do

Everything in flight in the sprint, in priority order. *(me)* = only I can do it.
Details are in the notes at the bottom. Ask Claude "where are we?" for an update.
The Command Centre reads this page every morning: keep the table below current whenever a
session starts, parks or ships a piece of work.

## Status

The same five fields every tracker keeps, for the products area as a whole. Update them at the
end of any session that changes something.

| Field | Current |
|---|---|
| Status | On track |
| Last session | 17 Dec: to-do refreshed, Products at a glance added |
| Next step | Run the Wonty framing session (core job, core loop, where AI is core) |
| Due | 18 Dec |
| Last updated | 17 Dec |

Status is On track, Behind or Blocked. Last session is a date plus one line on what happened. Next
step starts with a verb.

## Products at a glance

| Product | Status | Next step | Due | Last touched |
|---|---|---|---|---|
| Wonty (09, was Wont) | **Focus.** v2 design rounds on `claude/09-wonty-v2-ideas` (no PR yet) | Framing (core job, loop, where AI is core), then core screens and build; test with a few users | Users 23 Dec, AI feature week of 28 Dec | 15 Dec |
| Meander (11) | Live: spinning globe, 69 genres and Your thread (phase 5 wrapped up) | New iteration: list what feels wrong after using it, then rank it with the backlog's "Next iteration" *(me)* | When Wonty is tested | 22 Dec |
| Six AM (07) | Parked. PR waiting on me | #114 (Phase 8, every layer apart): say yes or no to the free Vercel Blob store, then merge or park | When Wonty is tested | 16 Dec |
| Selvedge (08) | Live, no active work | AI style read (see Later) | | 19 Oct |
| Mallow (04) | Live, no active work | One real user for a week (see Later) | | 12 Oct |

Shipped and done: Scribble (03), Inkling (05), Folio (06), Magpie (10).

## Now

**Job hunt:** see [Focus](https://claude.ai/artifact/EBNLSbWYvYyf7moz26PCuV#focus) for interviews, deadlines and what's next. Job Coach keeps it current each morning.

- [ ] Wonty: framing session (core job, core loop, where AI is truly core), then sketch the core screens *(me)*
- [ ] Wonty: build the core screens, then test with a few users *(me)*
- [ ] Wonty: ship the AI feature

## Next

- [ ] Meander: use it for a week, then write my list of what to fix for the next iteration *(me)*
- [ ] Six AM Phase 8 (hear every layer alone): every layer is now built from the song and laid out with one button. Next: listen on the new preview (kick first), adjustments, final review, then the merge yes (PR 114) *(me)*
- [ ] Inkling: check whether the kids-app pull request with `/demo` was merged *(me)*
- [ ] Fill in the keyring: paste each key into `.env.secrets.local` in the main folder (the empty lines are there; values from each app's `.env.local`) *(me)*
- [ ] Website (side project): finish the brief (MVP and stop line, requirements), then the design session. Branch `website-discovery`; ask Claude to "continue the website"

## Later

- [ ] Selvedge: the AI features. First the style read over a board (palette, silhouettes, pieces, style names, brands with search links), tested against the brief's answer key; then the hand-drawn character (decision 0022, proposed)
- [ ] Mallow: my own 5-minute phone review at mallow-omega.vercel.app, then one real patient (or someone with chronic pain) for a week; log in its feedback *(me)*
- [ ] Wonty retro: which of the squad's defaults (decisions.md) would I have made differently? *(me)*
- [ ] Six AM: the skipped checks on the live URL (`break-ui`, guidelines, simulated user test, a second device); see its backlog
- [ ] Scribble as a Mac app in Swift (#9)
- [ ] Show a product to one real person (#5)
- [ ] Rewrite the interview stories in my own words, now including Scribble and Inkling (#6)
- [ ] Inkling: five conversations with 16–25-year-olds to test the riskiest assumption (want to *learn*, not only feel better)
- [ ] Learn evals: Scribble's model eval (#1)
- [ ] Maybe: Playwright smoke test (#3), Anthropic's `webapp-testing` skill (#4)

## Done

- [x] Meander phase 5 and Your thread wrapped up as a first MVP (22 Dec)
- [x] One place to stay on track (#10): the Command Centre board reads this page every morning (17 Dec)
- [x] Cleared on 17 Dec as out of date: Wont daily use and its 21 Nov four-week check, Wont copy rewrite (superseded by Wonty v2), Selvedge in the Dock, the first Six AM Founder session and its `pnpm ship` step (phases 3 to 8 since), Scribble check on 17 Oct, Inkling demo rehearsal for Enthuse
- [x] Wont shipped as product 09: wont-peach.vercel.app (25 Oct); v1.1 sync between phone and laptop live (26 Oct)
- [x] Operating modes rolled out (decision 0026): playbook step 0, AGENTS.md, `pnpm new --mode`, `pnpm ship --preview`, shared docs at wrap-up (23 Oct)
- [x] Folio shipped as product 06 (wrap-up on main)
- [x] Six AM shipped as product 07: timeline, 48 synthesised loops, saving to Supabase (19 Oct)
- [x] Mallow shipped: mallow-omega.vercel.app (12 Oct)

- [x] Inkling shipped as product 05: polish sprint, Claude API, evals 8/8 (12 Oct)
- [x] Story bank gaps filled by Inkling's story: Ambiguity, Technical, Speed (#7, 12 Oct)
- [x] `pnpm ship`: deploy setup in one command (#8, 12 Oct)
- [x] Scribble shipped: scribble-notebook.vercel.app (10 Oct)
- [x] Judge the design skills: kept (#2, 7 Oct)

## Notes

- **#1 Evals:** first candidate is Scribble's feedback (in its backlog): ~8 sample pieces, a
  pass/fail checklist, Haiku vs Sonnet vs Opus.
- **#3 Playwright:** turn the user test's passing main flow into a test that runs on every change.
  The gap today: nothing checks a change didn't break yesterday's main flow.
- **#4 webapp-testing:** only if `user-tester` leaves gaps; it mostly overlaps.
- **#5 Real person:** no skill replaces this. On day 1 the biggest finds came from a real phone.
- **#6 Stories:** interviewers can hear a borrowed story; practise the 30-second version out loud.
- **#8 `pnpm ship`:** `vercel login` once; then one command I run myself (keys never pass through
  Claude) creates the project with the right name and Root Directory, copies env vars from
  `.env.local`, deploys and writes the URL into the card. A `vercel.json` replaces the "skip
  deployments" toggle. Saves ~10–15 min a day.
- **#9 Scribble for Mac:** learn SwiftUI on an app I use daily, same Supabase data as the web app.
  Decide: own public repo or inside `build-sprint`. For recruiters: README, short demo video,
  download in GitHub Releases. Opening without a warning needs Apple notarization ($99/year).
- **#10 One place:** also in Problems to solve; could be a sprint product.
- **Testing today:** `user-tester` (simulated user), `break-ui` and `web-design-guidelines`
  (edge cases and audits). Gaps: regression tests (#3) and real users (#5).
