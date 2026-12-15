# Your thread: eval report for the final review (15 Dec)

**PR:** https://github.com/OAJohansson/build-sprint/pull/113. Its base is the phase 5 branch. Retarget it to main once OAJohansson/build-sprint#110 merges.
**Preview:** https://meander-6p0x4q1j6-mimirswell.vercel.app

**The job:** after a week of exploring, what should I still know, and how would I notice? **The answer:** at most two recall questions a day, taken from what you opened. You mark each one Got it, Partly or Not yet, and those marks decide whether a school is Fading, Still with you or Not asked yet.

## Agent-checkable checks (evals.md, Your thread)

| # | Check | Bar | Result | Evidence |
| --- | --- | --- | --- | --- |
| T1 | Loop works | 3 of 3 runs | **pass**, 3/3 | user-testing/report-2026-12-12-your-thread.md, re-test 3 |
| T2 | Still play, never homework | 3 of 3 | **pass**, 3/3 | same report; the closest the tester came was "my two for the day" |
| T3 | Never in the way | every view | **pass** | same report; build shots laptop-closed-line, phone390-closed-line |
| T4 | Every question traces to graded content | 100%, 0 invented | **pass**: 288 questions, 345 hallmark versions, 0 untraceable, 0 claims beyond the content | evals/recall-bank-2026-12-15.md (grade 3 and re-check) |
| T5 | Groups come from recall marks; no count of opens | yes | **pass on the reworded bar**: the groups follow a school's newest mark (L173) and no counts are shown. Re-test 3 scored the old wording partial. | critic r5/r6; re-test 3 |
| T6 | Time logic unit-tested | all pass | **pass**, 56/56 | `pnpm -F 11-meander test` |
| T7 | Retention ≥ 60% by day 7 | owner's use | **not measured yet** | your real week |
| T8 | Questions answered ≥ 50% on ≥ 3 days (the riskiest assumption) | owner's use | **not measured yet** | your real week |

## Design critic

The same critic scored every round, fixed five-point scorecard, screenshots only:

| Round | Score |
| --- | --- |
| Direction r1 (T11) | 7 |
| Direction r2 | 9 |
| Build r3 | 9 |
| Build r4 | 8 (the groups reshuffled → L174) |
| Build r5 | 9 |
| Build r6 | **10** |

After r6 the critic checked the Partly, Not yet and "one more tomorrow" rows (Y29). The score held at 10, and a Not yet row lands under Fading. Two copy tweaks followed (Y30).

## User test (simulated, persona from user-testing/persona.md)

The first test found 4 issues:
- F1: the answer leaked in "Next from here".
- F2: no nudge to come back.
- F3/F4: schools landed in the wrong groups.

All four are fixed. Re-test 2 found N1, a broken "tomorrow" promise, now fixed. Re-test 3 over 10 simulated days:
- 14 of 14 promises kept.
- Jobs scored 4/4/4.
- M1–M4 copy items, all fixed.

## Guardrails

| Guardrail | Bar | Result |
| --- | --- | --- |
| Contrast, dimmest text in the panel | ≥ 4.5:1 | ≥ 7.1:1 |
| Phone targets | ≥ 44 px | yes |
| Network calls to a model API | 0 | 0 non-local calls |
| Owner's real data | untouched | test data only under `11-meander:test:*` via `?tdata=` |
| Paid API calls during the build | 0 | 0 (all grading in-session) |

## Decision log

L170–L174 and T150–T202 in decisions.md. Look at these four first:
- **L173:** a school's group comes from its newest mark, not from how often you opened it.
- **L174:** fixed group order, with today's question always on top.
- **T194:** a fading question is the first entry under Fading, with no label of its own.
- **T195/T197:** Partly brings a question back sooner than Got it: 2, 3, 7 or 15 days.

## For you to judge in the final review

- Wording: T192/T194, and "drum and bass and jungle" (taste, per the grader).
- Spacing: [2, 5, 14, 30] days, with at most 2 questions a day (`recall.ts`, marked as a shortcut).
- T7/T8: use it for a week. Both are read from `11-meander:recall` at the review.

## Skipped or not checked

- 200% zoom inside the panel, a real screen reader, and the reduced-motion knot animation checked by eye.
- The phone "one more tomorrow" screenshot; the laptop one was taken.
- On phone, closing the panel puts focus on the page heading, not back on the line.
- The critic's two optional tidy-ups: the topic beside the name on the row you just recalled, and showing the topic only when a group mixes topics.
- Advisory content notes for phase 5: infobox-style link reasons, and French house ← Tech house as the thinnest root.
