# Brief addendum: Your thread, from "where I've been" to "what I still know"

Written 10 Dec 2026 by discovery from the owner's ask (10 Dec), `brief.md`, `user-testing/persona.md`,
backlog #22, #37, #44 and F5, and the evidence in `thread-research.md`. Calls marked
`(assumed: …)` are the smallest reversible answer where the owner hasn't spoken yet.

## 1. Problem and who

The owner, 10 Dec: *"Your thread needs to be a progress of what you're working on. I also want to
incorporate something that helps the user internalize the information, so that this doesn't end up
being something that you just read a bit for fun but never really internalize."*

Today the thread counts what Sam **opened** ("5 of 27 schools started", "3 of 4 ideas"). Opening
isn't knowing, and the count flatters the feeling of knowing. Sam (curious, visual, wanders in
small pieces, leaves anything that feels like homework or a scorecard) explores for a week and
can't tell what stuck.

## 2. Jobs to be done

1. **Core:** When I come back after a week of exploring, I want to find out what I can still
   recall, so I know what has stuck and notice it for myself, not because a counter says so.
2. When something I explored has started to fade, I want it brought back briefly at a moment I'm
   already in the app, so I keep it without setting up a study session.
3. When I open the app, I want to see what I'm in the middle of, across all topics, so I can pick
   the thread back up without rereading. *(Today's "Started" list and "Next from here" already do
   most of this; keep them.)*
4. When an idea clicks, I want to put it in my own words in one line, so it becomes mine. *(Later;
   see the objects table.)*

## 3. Today's alternatives

- **Rereading the card:** easy and feels like learning, but it's the weakest way to keep anything
  (rereading raised confidence while lowering recall a week later; Roediger & Karpicke 2006).
- **Anki or other flashcards:** works, but Sam would have to write the cards, in a separate app,
  as a daily chore. That's homework, which Sam leaves.
- **Notes:** a bit of generation, but never looked at again.
- **A Claude quiz or Socratic module:** good for depth, but off the map, one topic at a time, not
  spaced over days, and a whole session.
- **Nothing:** the most likely one today. Sam explores, enjoys it, forgets.

## 4. Riskiest assumption

**Sam will answer recall questions at all, and they'll feel like part of the play rather than a
test (value).** The persona dislikes "anything that looks like a school syllabus or a progress
scorecard"; the research names this risk too (`thread-research.md`, "Risks"). If Sam skips the
questions, the strong evidence for recall doesn't matter.

Second (feasibility): **good questions can come from content we already have** (links like "house
grew out of disco", the ideas and thinkers on each card) without writing new claims or calling a
model at run time.

**Cheap checks:**
- Feasibility first, agent-only: generate the question set from today's content and have an
  independent grader mark each one answerable, not trivial, and traceable to a graded source.
- Value: a rough prototype that asks 1 or 2 due questions when the thread opens, with a fast
  clock (a "pretend 3 days passed" switch) for the simulated tester, then the owner's own week of
  use. Count answered vs skipped, and ask "did that feel like a quiz?"

*Evidence:* recall beats rereading, **strong**; recall beats multiple choice, **strong**
(`thread-research.md` §1). That it feels like play to this person: no evidence; that's the bet.

## 5. Success measures

These are proposed bars; `evals.md` has no section for this feature yet, so the PM copies or
changes them there before the build.

| Signal | Measure | Bar | Who checks |
| --- | --- | --- | --- |
| **Retention, not exposure** | Of questions asked again **≥ 2 days** after the last time, share self-marked "got it" | ≥ 60% by the end of the owner's week, and rising from the first ask | Owner's own use (read from localStorage) |
| Answered at all (riskiest) | Share of shown questions answered rather than skipped, over 7 days | ≥ 50%, on at least 3 different days | Owner's own use |
| **Guardrail: still play** | Simulated tester's words, then the owner's | Tester never calls it homework, a test or a chore, in 3 of 3 runs; owner says the map still feels like play | Agent (tester), then owner |
| Guardrail: never in the way | The map, globe and cards open with no question in front of them; skip is one action | Yes, every view | Agent |
| Guardrail: accuracy | Every question and answer traces to a graded link, idea or thinker | 100%, 0 invented claims | Agent (independent grader) |
| Honest progress | The thread's top line counts what you **recalled**, and "opened" is shown apart from it | Yes | Agent |
| Time logic | Due-date and gap rules unit-tested (normal case, midnight, month end, empty history, a long gap) | All pass | Agent (`pnpm -F 11-meander test`) |
| Loop works | Simulated tester: explore 2 schools, skip 3 days, answers a due question and sees the answer | 3 of 3 runs | Agent (tester) |

## 6. Objects

| Object | Lifecycle | Connections | Screen states | Trust | Call |
| --- | --- | --- | --- | --- | --- |
| **The thread** (one, across all topics) | Exists from the first open; grows as you explore and answer; never ends; a reset clears it | Holds entries from every topic; shows what's due | Empty: "Wander a bit; the thread will ask you about it later." One / many: due questions first, then what you're in the middle of. Stale (a school removed from the content): drop it quietly | A count of opens reads like knowing; a big total reads like a scorecard | **MVP**: one thread, as the approved M1 menu shows |
| **Entry** (a school or genre in progress) | Created when its card is opened (today's code); changes as ideas are opened and questions answered; no "done" state | Belongs to a topic; has the questions about it | One row per entry, newest first, as today; recall shown beside "opened" | "All ideas seen" overclaims (F1); don't call anything "learned" | **MVP**: keep today's entry, add how it's recalled |
| **Question** (recall prompt) | Made from content, not stored: one per link ("What grew out of disco?", "Where did house come from?"), per school's ideas ("Name one of Stoicism's big ideas") and thinkers/artists; only about things you opened | Belongs to an entry; has a schedule; answer = the graded link, idea or thinker, with its source | None due: thread shows no question block at all. One / many: at most 2 per visit. Stale (content renamed): the question disappears with its source | A question with a wrong or vague answer would teach an error; too easy reads as patronising | **MVP**: generated from graded content, so no new claims and nothing to grade beyond today's sources |
| **Answer** (one attempt) | Created when Sam reveals and marks "got it / partly / not yet"; only the mark and date are kept | Belongs to a question; moves its schedule | After reveal: our answer with its source, then the three marks. Error: if storage fails, show the answer anyway and don't schedule | Self-marking can be generous; seeing our answer every time keeps errors from sticking (`thread-research.md` §4) | **MVP**: free recall (think it or type it), then reveal, then self-mark. Typed text isn't kept |
| **Review schedule** | A question becomes due the first time **≥ 2 days** after its school was opened; "got it" pushes the next ask further out (about 2 → 5 → 14 → 30 days), "not yet" brings it back in 2 days | One per question; read from localStorage | Nothing due / some due / many due (show 2, the rest wait) / long gap (after weeks away, show 2, not a pile) | A pile of overdue questions after a break feels like debt, which is the opposite of play | **MVP**: one fixed ladder, a plain function in `src/lib` with tests. A smarter algorithm is **Later** |
| **"In your words" note** | Optional one line on a school; editable; becomes the cue for later questions | Belongs to an entry | Empty: a quiet "Say it in a line?"; filled: shown on the entry | A blank box can feel like homework | **Later**: generation is moderate evidence, and testing two new asks at once muddies the riskiest-assumption test |
| **Topic** (philosophy, music, …) | Exists in the content; a new topic adds entries | Each entry and question is tagged with its topic | One topic / several: entries labelled by topic in the one thread | Mixing topics could confuse which map you're in | **MVP**: as a label only; the per-topic thread links in the menu (M2) are **No** for now |
| A score, streak or "% learned" | – | – | – | Exactly what the persona flees; a streak punishes a break | **No** |

## 7. MVP and stop line

**MVP:** the one thread keeps "Next from here" and the list of what you're in the middle of, and
adds **"From your thread"**: up to 2 due questions about what you explored ≥ 2 days ago. You recall
it (in your head or typed), reveal our sourced answer, mark it, and the schedule moves. The top
line becomes what you recalled, not what you opened. Everything in localStorage, no backend, no
model calls, no new content claims.

**Stop line (to the backlog):** "in your words" notes, drawing links yourself ("Place it", #39),
typed answers that are checked automatically, a smarter scheduling algorithm, streaks, scores or
reminders/notifications, questions from articles, AI at run time (the Socratic AI stays in the
backlog with its cost estimate).

**Open product questions for the owner**

| # | Question | Recommendation | Why |
| --- | --- | --- | --- |
| a | One thread across all topics, or one per topic? | **One across all topics** (PM's call too) | The approved M1 Shelves menu shows one; mixing topics in practice also helps memory (interleaving, not checked here, so treat as a bonus, not a reason) |
| b | Where do questions come from: written per school and graded like other content; generated from existing content (links, ideas, thinkers); or AI at run time? | **Generated from existing content** | No new claims to grade, covers every school and genre at once, and run-time AI is ruled out (no live or paid calls). Hand-written questions can be added later for schools where the generated ones are weak |
| c | Free recall then reveal and self-mark, or multiple choice? | **Free recall, then reveal, then self-mark** | Recall beats recognition (`thread-research.md` §1, **strong**); self-marking avoids needing a model to grade free text. Typing is optional so it stays light |
| d | When does it ask: on opening the app, only in the thread panel, or after closing a school? | **In the thread panel, with one quiet line on opening ("2 things to recall") that you can ignore**; never a pop-up, never after closing a school | Spacing works in days, not minutes (`thread-research.md` §2, **strong**), so "after closing a school" is too soon; a pop-up on open would put school in front of the map |
| e | Does the top line change from "N of M started" to what you recalled? | **Yes**, with "started" kept as a quieter second line | Exposure is the weakest signal (`thread-research.md` "What this means" §1); progress meters have no learning evidence (`research-learning.md` §3, **thin**) |

## 8. Evidence per call

- Ask before telling, recall over rereading: `thread-research.md` §1, **strong**.
- Recall over multiple choice: `thread-research.md` §1 (Rowland 2014), **strong**.
- Bring things back days later, gaps growing: `thread-research.md` §2, **strong**. The exact
  ladder (2 → 5 → 14 → 30) is our guess inside that finding.
- Always show the answer after: `thread-research.md` "What this means" §4, which names the risk
  but gives it no strength label and no citation of its own; treat it as **thin** here and a safe
  default.
- "In your words" note: `thread-research.md` §3, **moderate**: so Later, not MVP.
- No scores, no big progress meter: `research-learning.md` §3, **thin**, plus the persona's
  "no scorecards".
- That a curious, playful learner will answer at all: **no evidence**; the riskiest assumption,
  tested by the owner's week.
