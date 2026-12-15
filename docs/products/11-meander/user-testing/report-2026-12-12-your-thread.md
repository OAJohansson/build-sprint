# User test: Your thread (Strand ledger, slice 2), 12 Dec 2026

**Persona:** Sam (persona.md) · **Method:** simulated (user-tester agent), laptop 1440×900 and phone 390×844, Playwright + Chrome · **Build:** `36de858`, dev server on test keys only (`?tdata`, `?tdays`, `?treset`).

## Verdict

"The question itself is nice: one big line, I try to remember, I check, and I'm done in under a minute. Nothing about it felt like school. But nothing told me a question was waiting, and when I did find one, the answer was printed just below it under 'Next from here'."

## Jobs

| Job | Score 1–5 | Why |
|---|---|---|
| 1. Come back after a week and find out what I still recall | 3 | Loop works; but the answer shows before trying (F1) and nothing on the map says a question waits (F2) |
| 2. Fading things brought back briefly while in the app | 2 | Only asks if you open the menu, then Your thread |
| 3. See what I'm in the middle of, across topics | 4 | One list across both topics; one tap opens a school, switching topic |

## Scenarios

| # | Scenario | Result | Main issue |
|---|---|---|---|
| 1 | First open, nothing explored | pass | Menu still says "Everything you've explored in philosophy" (F6) |
| 2 | Explore two schools, come back 3 days later, recall (laptop, phone) | struggle | No nudge (F2); answers visible in Next from here (F1) |
| 3 | A week of history: groups, answer, Not now, follow a school | pass with friction | Disco "Got it… back in 5 days", next day back under Fading (F3) |
| 4 | Lots of history, folds | pass with friction | "45 more · Not asked yet" reads like a backlog; no way to fold back (F7) |

## Findings

| ID | Severity | What | Suggestion |
|---|---|---|---|
| F1 | major | "Next from here" under the open question lists its answer ("Socrates and Plato · inspired Neoplatonism" under "What did Neoplatonism grow out of?"); 3 of 3 runs | Hide Next from here until the answer is revealed |
| F2 | major | No "2 things to recall" line on the map (L76, slice 3); the menu entry doesn't say anything is due | Build the line; a due count in the menu entry |
| F3 | major | A school just marked "Got it… back in 5 days" shows under Fading the next day with its next question | Keep it under Still with you while its next question is asked ("one more about Disco") |
| F4 | minor | A school asked for the first time shows under Fading ("You haven't asked me yet") | First asks belong to Not asked yet |
| F5 | minor | "asks again next time" means tomorrow | "asks again tomorrow" |
| F6 | minor | Menu subtitle names one topic; the thread mixes both | "Everything you've explored" |
| F7 | minor | Folds can't be closed; kept rows have no topic line | "Show fewer"; topic word on kept rows |
| F8 | minor | "Where did Hardcore come from?" reads as hardcore punk | Name the kind of music where the name is ambiguous |
| F9 | polish | Phone scroll area 396 px in a 390 px viewport (6 px sideways overflow) | Clamp the width |
| F10 | polish | Nothing closes the moment after today's two | One quiet line after the last mark |

## Evals (T1–T8)

| # | Result |
|---|---|
| T1 Loop works | pass 3/3, but in 3/3 the answer was visible before the reveal (F1) |
| T2 Still play | pass 3/3; one warning: "45 more not asked yet" "looks like a pile I'm behind on" |
| T3 Never in the way | pass: no question in front of the map or a card in any open (2 viewports × 4 datasets); skip 1 tap; Esc closes |
| T4 Accuracy | graded separately (data evals); spot check 7/7 sourced |
| T5 Honest progress | partial: groups are recall-based; the eval wording assumed a top line the canvas dropped (L76), so the eval was reworded |
| T6 Time logic | pass, 49/49 tests |
| T7, T8 | need the owner's real week |

Guardrails: worst contrast 7.1:1 (laptop), 7.7:1 (phone); phone targets ≥ 44 px; 0 network calls outside localhost.

## Value

Earns its place: the single big question and "try, then show"; one tap from a row to its school, across topics. Sam would answer the two questions weekly *if they knew they were there*. Missing: the map line (F2). Progress idea for later: a one-line "This week you recalled Disco, Neoplatonism and Daoism" (backlog).

Screenshots were kept in the session scratchpad, not the repo.

---

# Re-test after fixes (same day, build `89264c1`)

**Verdict:** "Now I notice it. A small amber '2 things to recall' sits in the corner, I tap it, try to remember, check, and I'm done. The answer doesn't give itself away any more." But: "It said Stoicism. Twice."

All ten first-round findings fixed (F10's closing line works but its promise breaks, N1). Jobs: 4 (was 3), 3 (was 2), 4 (4). Map line noticed on first look in 4 of 4 opens; not a nag (never grows past 2, counts down, disappears when done).

| ID | Severity | Finding | Suggestion |
|---|---|---|---|
| N1 | major | "The thread asks about Stoicism tomorrow" on two days running; the one Fading school is never asked because newer due questions take both places (seen on days 0, 1, 2, 5, 7) | Fading or promised schools first in the next day's two; only name a school that will be asked |
| N2 | minor | After Got it the row says "back tomorrow", the same as Partly and Not yet: "Got it didn't count" | Show the question's own gap ("this one in 5 days") apart from the school's next question |
| N3 | minor | Group order follows the open question; with lots of history "47 more · Not asked yet" sits right under it | Fixed group order, the open question above all groups |
| N4 | polish | Laptop: the map line touches the top edge of an open school card | Hide it while a card is open |
| N5 | polish | "Show fewer" only at the bottom of a 3,000 px list | Also by the group heading |

Evals: T1 3/3 (answer hidden in 6/6), T2 3/3, T3 pass, T5 partial (wording updated 12 Dec). Guardrails: contrast ≥ 7.1:1, phone targets ≥ 44 px, no overflow, 0 non-local calls.

---

# Re-test 3 (15 Dec, build `73046ef`)

**Verdict:** "It keeps its word now. Every time it said 'asks about Stoicism tomorrow', the next day opened with Stoicism."

Multi-day check: 10 of 10 promises kept over days 0–10 in a row, 4 of 4 with gaps (0, 1, 2, 5, 7); the Fading school is no longer starved; the map line never grew past 2 and went away after both questions on 11 of 11 days. N1–N5 all fixed. Jobs 4, 4 (was 3), 4. T1 3/3, T2 3/3 ("my two for the day"), T3 pass.

| ID | Severity | Finding | Suggestion |
|---|---|---|---|
| M1 | minor | Closing line "asks about Stoicism tomorrow" above a Stoicism row saying "this one again in 5 days" | Promised rows say tomorrow |
| M2 | minor | Partly gives the same gap as Got it | A shorter gap for Partly |
| M3 | polish | "Stoicism moved to Fading." when it was already there | "stays under Fading" |
| M4 | polish | Phone: "The Enlightenment and Kant ·" leaves the topic alone on the next line | Keep the dot with the topic |
