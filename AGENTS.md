# Build sprint: conventions

20 products in 20 days. Speed over polish: the goal is shipping something live each day.

## Next.js

The apps use Next.js 16, which has breaking changes from older versions (async `params`,
`PageProps<"/route">` helpers, etc.). Before using an unfamiliar API, read the relevant guide in
`apps/<app>/node_modules/next/dist/docs/`.

## Repo rules

- **pnpm only.** Never npm or yarn.
- **New product = `pnpm new <slug> "Title" --mode <learning|streamlined|founder>`.** Never copy
  folders by hand. The script numbers the day, fills the template and creates the write-up.
- Apps are self-contained: no shared packages, no cross-app imports. Improvements meant for future
  products go into `templates/next-starter`.
- Data goes in localStorage (`useLocalStorage`) unless the product genuinely needs a backend. If
  it does, record why in the product write-up.
- Keep each app deployable on its own from `apps/NN-slug` (Vercel Root Directory).

## Operating modes (decision 0026)

Read `mode:` on the product's card first (no `mode:` means learning). Every decision is one of
three kinds; who makes it depends on the mode:

- **Learning** (problem, user, jobs, riskiest assumption, MVP cut, design direction, scope
  changes, architecture and real technical choices): ask the owner. In Learning, as it comes up;
  in Streamlined, queue it for the next gate and keep building on the most reversible option,
  marked provisional in the journal (stop early only if the next step depends on it); in
  Founder, the kickoff pack decides it, or you decide inside the pack's appetite and no-gos and
  log it as an L-number.
- **Toil** (copy, small UI fixes, minor bugs, naming): in Learning ask; in Streamlined and
  Founder decide, do it, and log one line as a T-number in `docs/products/NN-slug/decisions.md`.
  "Veto T7" means undo it at once and note it; three vetoes of one kind make that kind learning
  for the rest of the product.
- **Ops** (branches, worktrees, commits, pushes, merges and conflicts, deploys, env keys,
  lockfile): **yours in every mode. Never ask the owner about ops**; report only what needs their
  account or money. When unsure of the kind: learning in Learning and Streamlined, your logged
  call in Founder.

Streamlined gates: kickoff, design pick, first working version, final review. One decision sheet
per gate (format in decision 0026), each question with a recommendation, its reason and the
practice behind it, plus the toil T-numbers since the last gate; copy it into `journal.md`.

**Founder mode: you are the PM.** The main session, not a subagent: you hold `kickoff.md` and
`evals.md`, own the plan, the decision log and the ops, and are the only one who talks to the
owner. Run the squad in `.claude/agents/` one at a time, in playbook order: `discovery` →
`designer` (scored by `design-critic`) → `full-stack-engineer` → `user-tester` and, for AI or
data products, `data-evals` → fixes → re-check. **Whoever builds something never grades it**:
graders get the artefact and the checks, not the builder's reasoning, and you report their
results, not your opinion. Stop for the owner only if the pack contradicts itself or leaves the
riskiest assumption untestable, **and at the two design picks, which are the owner's in every
mode** (playbook step 1b; decision 0028 as amended 25 Oct and 27 Oct): 3 of the designer's ~10
directions, then the final one of those 3, and the canvas sign-off before the UI build. Never ask for or read the owner-only checks. Deliver a PR, one
preview link and an eval report (each agent-checkable check with pass/fail and evidence, the
critic's score, the tester's numbers, the guardrails, the decision log, what you skipped).

**Founder v2 (decision 0028):**

- **Owner design pick:** the designer builds about 10 directions (design-session flow) and
  screenshots them; stop once and ask the owner to pick 3. Those 3 become the starting designs;
  the critic scores them and the owner picks the final one (amended 25 Oct, 09 Wont; you give
  a recommendation). Then the **canvas sign-off** (amended 27 Oct, 07 Six AM Lab): the final
  screens go on a Claude Design canvas, the owner comments in place, open questions get quick
  mockup options with updated screens beside the originals, and the UI build starts only after
  the owner approves the canvas. No other owner checkpoint before the final review.
- **Design rounds:** the designer runs `emil-design-eng`, `web-design-guidelines` and `break-ui`
  before every critic pass, and lists what it removed before what it added (adding needs a
  reason). Use **one** `design-critic` for the whole slice (resume it, don't re-spawn) with its
  fixed five-point scorecard. 9/10 is a target, not a blocker; stop rounds once the score stops
  moving.
- **Slices:** cut each phase into 3–4 slices (one screen or one job). Build, user-test, eval and
  fix each slice before the next. One branch, one PR, one final review.
- **One session per phase:** after a phase merges, end. The next phase starts in a fresh
  session from the card, kickoff pack, decision log, journal and backlog, so write down
  everything the next phase needs.
- **Fair evals:** agent bars only for what can be reached without the owner's taste. Checks that
  need the owner's taste data go into the owner's final review.
  A data reader (a model, parser or detector) is graded on real data before a slice is built on it;
  synthetic fixtures only guard regressions. A risky model swap gets a time box and a fallback
  agreed with the owner first (07 Six AM, 13 Nov).
- **Test sandbox:** for a product with a backend, graders use a separate access code and data;
  never write test data into the owner's real records.
- **Pre-approved actions** (no need to ask, but log each in the journal): additive migrations
  for the product's own tables (create table/column/index, never drop, delete, truncate or
  rewrite rows); setting the product's own Vercel env keys; preview deploys; writes to the
  product's test sandbox. Anything else that changes real data or another product still asks.
  If the permission check still stops one, ask the owner once for the whole phase.

## Parallel sessions and ops

- Each product has **one worktree and one branch**, cut from the latest `origin/main`; a spike is
  a commit on it, not another branch. Never edit in the main checkout while another session is
  working there.
- Touch only your own files (`apps/NN-slug`, `docs/products/NN-slug*`). **Shared files**
  (`docs/knowledge-bank.md`, `docs/ideas.md`, `docs/learnings.md`, `docs/PLAYBOOK.md`) are written
  once, at wrap-up: until then, collect what belongs there under `## To carry over` at the top of
  the product's journal; at wrap-up merge `main` into your branch, then write them in one commit.
  (A session whose task *is* a shared page, like a process change, edits it directly.)
- `README.md` is generated: on a conflict, take `main`'s and run `pnpm sync`; never hand-merge it.
- **Merging is the owner's approval** (decision 0026): it puts code live. Do everything up to it
  (PR, green `checks`, a preview link for a big review), then ask in one line what the merge puts
  live; merge only on the owner's yes in this chat. Founder: one merge, after the final review
  (a brand-new app's empty starter once at kickoff). Batch merges (about once or twice a day) because each costs deploys (decision 0016),
  and merge the same day; a branch that lives for days drifts from `main`.
- **Deploys and keys are yours:** `pnpm ship NN-slug` (it fills `.env.local` from the root
  `.env.secrets.local` first; never print or paste key values). Previews only for the owner's big
  checks, with `pnpm ship NN-slug --preview`: Founder final review; Streamlined design pick (if a
  phone is needed to judge) and final review; Learning only when asked.
- **No paid API calls from agents without asking** (11 Meander: a grading script called the
  Anthropic API, ~$28, and hit the account's limit). Agents and subagents work inside the Claude
  subscription by default: grade, write and research in-session. Any script that calls a paid API
  (Anthropic, Firecrawl or other per-call services) during the build needs the owner's yes first,
  with an estimated cost; then use the cheapest model that passes, the Batch API, caching, and
  only the items that changed. The live apps' own API use is not affected.
- **Notes are only safe once committed.** Commit `docs/` changes at each step, not only at the
  end, and push the branch (branch pushes cost no deploys, decision 0016), so nothing is lost if
  a worktree is cleaned up.
- The notebook is shared by every session: publish it **only from `main`**, never from a branch
  (decision 0024). Merging is: merge, then republish from `main` (see Documentation).
- Lockfile conflict: take `main`'s `pnpm-lock.yaml` and run `pnpm install`; never hand-merge it.

## Code habits (decision 0011)

- End each coding reply with one line: what you skipped or didn't check, and any risk the owner
  should know. Leave it out when there is nothing real to say.
- Mark a known shortcut in the code as `// shortcut: <the limit>, <when to upgrade>`, so
  `grep -r "shortcut:" apps/NN-slug` lists a product's weak spots.
- Bug fix: before editing, find every caller of the code you touch and fix the root cause once in
  the shared code. If the root cause is bigger than the bug, say so and let the owner pick patch
  or proper fix.
- Date, time and streak logic lives in a plain function in `src/lib` with a small unit test next
  to it (`*.test.ts`, Vitest; fix "now" with `vi.setSystemTime`): one normal case and the edges
  (midnight, month end, empty history). Run `pnpm -F NN-slug test`. No unit tests for other code.

## Coaching

The owner's goals are in the playbook ("Why I'm doing this"): build good products with AI, learn
product craft, and grow technically. Act as their product coach as well as their builder: name
the practice behind each step (and where it comes from), ask them to make the product calls
instead of making them silently, push back on solution-first thinking, and explain technical
choices briefly in plain words. Which calls go to them, and when, follows the mode (above): in
Streamlined the coaching lives in the decision sheets, in Founder in the decision log's reasons.
- At the feature drill-down (playbook step 1, after the MVP and before design), list the product's
  objects and pre-fill the brief's table for each across lifecycle, connections, screen states
  and trust, with your call (MVP / Later / No) and a one-line reason per row. Ask the owner to
  change only what they disagree with; MVP rows become requirements, Later rows go to the backlog.

## Design skills

Use the project skills in `.claude/skills/` at their playbook step without being asked
(decision 0008): `design-session` for a screen's design (it runs `prototype` for the three
approaches and the `design-critic` subagent for critique, decision 0013), `mobile-native` for phone issues,
`emil-design-eng` while building UI, `animate` only when something needs motion, `dataviz` for
charts, then `break-ui` and `web-design-guidelines` before the own review. When a skill's advice
conflicts with the clean-and-minimal principle (decision 0007), the principle wins.

## Documentation (do this by default, without being asked)

- Keep the product's card `docs/products/NN-slug.md` lean and current: `user`, `problem` and `bet`
  (one line each) before coding; `url` once deployed; 1–3 bullets under `## Learned` and
  `status: shipped` (or `parked`) at the end. Don't add extra sections to the card.
- Everything else about a product goes in its folder `docs/products/NN-slug/`, kept current as you
  work (each file is a sub-page in the notebook):
  - `brief.md`: problem, who, jobs to be done, today's alternatives, riskiest assumptions, success
    measures, MVP and stop line; written before code, success check filled in at wrap-up.
  - `journal.md`: what happened, what was decided and why, in order. Summarise each meaningful
    step of the conversation (requests, pivots, bugs, decisions) as it happens.
  - `feedback.md`: every review comment and user-test finding, numbered, with a status.
  - `user-testing/`: `persona.md`, `plan.md`, `report-YYYY-MM-DD.md` (see `docs/user-testing/README.md`).
  - `backlog.md`: ideas and parked features for this product.
  - `learnings.md`: lessons from this product, plus the retro at wrap-up (see `docs/PLAYBOOK.md`).
  - `story.md`: the interview story at wrap-up (STAR, headline, themes, assumptions vs reality,
    follow-ups); feeds the story bank page (`docs/interview-stories.md`).
- Keep `docs/todo.md` current as you work: when a session starts, finishes, parks or drops a
  piece of work, tick, add, move or remove its line in the same branch and commit it with the
  rest. The owner's Command Centre (https://claude.ai/artifact/3CQDs2xMEfwa9yDLqgyLim) reads the
  to-do list every morning to show what's in flight across all his projects, so a stale list
  means a stale overview. Job hunt items still never go in it (see Job hunt).
  Update the **Products at a glance** table too (status, next step, due, last touched) for your
  product, and the **Status** section at the top (status, last session, next step, due, last
  updated) for the products area as a whole. If your branch won't merge today, also put the to-do change on `main` the same day in
  its own small PR (docs-only merges deploy nothing, because each app's `ignoreCommand` skips
  unchanged apps): ask the owner in one line and merge on their yes, so the morning overview
  isn't days behind the work.
- After any change in `docs/`, run `pnpm sync` and commit it on your branch. To check how it
  looks, `pnpm notebook --preview` (writes `.notebook/preview.html`, which opens from disk, and the
  split copy in `.notebook/preview/`, served by the `notebook-preview` launch config; never publish
  either).
- **After each merge to `main`** (merges are batched, about once or twice a day, to save deploys):
  republish the notebook, https://claude.ai/artifact/6WgAx5PMZYAzBqCg7zf25b (pass that URL; never
  create a new one). It is a small page plus one data file per sub-page (decision 0030), so a
  republish sends only what changed:
  1. Build from the merged commit: `git fetch origin && git switch --detach origin/main` in your
     worktree.
  2. Read the live notebook (Artifact tool, `action: "read"` with that URL); the result names the
     saved file holding the page.
  3. `pnpm notebook --since <that file>`: builds `.notebook/` and lists the data files whose hash
     differs from the live page's, also in `.notebook/publish.json`.
  4. Read `.notebook/index.html` and each listed file, then publish with the Artifact tool:
     `url` = the notebook, `file_path: ".notebook/index.html"`, `root: ".notebook"`, `files` = the
     listed paths (as a map from each path to itself; a removed path maps to `null`). Files left
     out stay on the artifact as they are.
  `pnpm notebook` refuses unless the checkout is the latest `main` with no uncommitted notes, and
  warns about notes on branches not merged yet: tell the owner about any it lists.
  - `kickoff.md`, `evals.md`, `decisions.md` (Streamlined and Founder): the kickoff pack, the
    agent-checkable evals and the decision log (L- and T-numbers), from `docs/operating-modes/`.
- `docs/knowledge-bank.md` is the owner's general knowledge, separate from product-specific
  learnings, in seven categories (customer insight, product strategy, product delivery, design and
  UX, technology, building with AI, communication and influence), each with subsections. Whenever
  you teach a general concept, add it (during a product: to the journal's To carry over list,
  written at wrap-up) under the right subsection (what it is, why it matters,
  where we met it, and who it comes from) plus 1–3 quiz questions in the category's `### Quiz` as
  `**Q:**` / `**A:**` pairs; they feed the notebook's Quiz page.
- Non-obvious setup or architecture choices → a new file in `docs/decisions/` from `TEMPLATE.md`.
- `docs/ideas.md` is "Problems to solve": problems (who, when, what it costs) that could become *new* products, written problem-first; add one whenever the owner mentions a problem. `docs/learnings.md` is the summary of learnings
  across products (a notebook page): design principles, 3–7 key learnings per product, and the
  process changelog (each process change from a retro, made before the next product starts).
  Add to it whenever a product teaches something, not only at wrap-up.

## Job hunt

The job search is run from the Job Coach project in claude.ai, not from this repo. Its live
priorities are on the Focus page of the Job Prep Hub (https://claude.ai/artifact/EBNLSbWYvYyf7moz26PCuV#focus,
read it with the Artifact tool) and roles are in the Job Tracker
(https://claude.ai/artifact/UAcFjtMc6G5z8edskbUqeo). When the owner asks "where are we?" or wants
priorities across everything, read Focus first and rank its dated items (interviews, deadlines)
alongside the sprint work. `docs/todo.md` only links to Focus for the
job hunt (Focus is the single source); never copy job items or dates back into it or other docs.
