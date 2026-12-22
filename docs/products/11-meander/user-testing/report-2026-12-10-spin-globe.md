# User test: spin globe and side menu (slice 1), 2026-12-10

Simulated (user-tester agent), Playwright 1440×900 and 390×844 touch, build on `claude/11-meander-phase5-spin-globe-1d8421`. Full report relayed to the PM; summary here.

**Verdict (Sam):** spinning is fun, picking an era or group turns straight to it, threads answer "where from" in under a minute; would open it before a Claude session. Confused by group labels beside the wrong schools after a spin, and by Music living behind the unlabelled ☰.

| # | Scenario | Result |
|---|---|---|
| 1 | S1 existentialism | pass, 2 clicks, ~70 s, 3/3 correct |
| 2 | M-S1 house | pass, 3 of 3 |
| 3 | Reach a named school ≤ 2 actions (eval S1) | **fail 2 of 5**: other-topic schools take 3 (☰, topic, group); no search |
| 4 | Drag inertia, click, arrows (S3) | pass laptop and phone |
| 5 | Reduced motion | pass, 0 px glide |
| 6 | Phone drag / targets (S4) | drag pass; targets 28 of 30 ≥ 44 px (Vedānta 93×41, Post-structuralism 46×36) |
| 7 | Side menu | pass with friction |
| 8 | S5 lost and back | pass |
| 9 | Keyboard only | pass; focus drops to body after Esc |
| 10 | Spot-check 3 schools (S9) | pass, 16 dates 0 wrong, 12/12 SEP links 200 |

Findings: F1 major, region labels beside other regions' schools after a spin · F2 topic name in the header looks clickable but isn't · F3 Your thread card says "across all topics", shows one · F4 focus lost on Esc, Tab order jumps · F5 two phone targets under 44 px · F6 "soon" contrast 2.4:1, dimmed hover labels 2.4:1, 5 of 7 topics are "soon" · F7 thinker label runs into a neighbour · F8 a topic reopens at the last rotation.

Guardrails: accuracy 0 errors; reduced motion 0 px; phone drag scroll 0 px; worst contrast 2.37:1 (menu "soon").
Value: wants a jump-to-name and one thread across topics (goes to the Your thread workstream, L70+). Suggests a "This week" strip in Your thread.
