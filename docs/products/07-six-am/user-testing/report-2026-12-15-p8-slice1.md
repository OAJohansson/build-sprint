# User test: Six AM Phase 8 slice 1 ("Drums apart"), 2026-12-15

**Persona:** the owner, a club-goer remaking a loved drop's drums by ear, no theory, reads almost nothing · **Method:** simulated (agent), desktop Chrome 1440 × 900 and 1280 × 800 · **Build:** 7772c3e, sandbox `/dev/drums-apart` on :3007 (tgheer1, tgheer2, riesling1, riesling2, chardonnay1) · Shots: `shots-2026-12-15-p8-slice1/` (c8175e4). The tester couldn't write files; the PM saved this report from its hand-back.

## Verdict
"Finally: I press the kick and I hear only the kick, about 11 seconds after the loop starts, and the drums row tells me how long that takes. But when I pressed 'Only this' on the clap I got the kick and the clap together. And in Make, the kick row on two of the five loops says it's 'probably the bass', even though Listen just played me a clean kick. I'd keep using it, mostly in Listen."

## Jobs
| Job (E13 / plan) | Score 1–5 | Why |
| --- | --- | --- |
| Hear the kick alone (E13) | **4** | one tap once the split is ready; "splitting, 11 s left" visible without hover; but the next part *adds* to the kick (U8-1) |
| What's in each part, how sure (report only) | 4 | "unsure" and a dashed block visible without hover on 3 of 5 loops; the reason is one hover away; "unsure" small and flush on the row's bottom line (U8-6) |
| Rough fallback is clearly rough (report only) | 4 | "rough split" and striped bands visible without hover; "Low band" means kick only after hover (U8-7) |
| Hear a part in Make (E13) | **3** | A always names and plays the row's part (5/5 loops); but Kick is "off · probably the bass" on tgheer1 and tgheer2, and B plays the whole kit against A's one drum (U8-2, U8-3) |

## Scenarios
| # | Scenario | Result | Taps / time | Main issue |
| --- | --- | --- | --- | --- |
| P8-S1 | Kick, then clap, then hats alone, then all but kick (5 loops) | struggle | 8 taps incl. Play (5 if "Only this" switched parts); kick alone 10.1–11.1 s after the loop starts; ~31 s on a first-ever visit (model download) | "Only this" on a second part keeps the first playing (U8-1) |
| P8-S2 | What's in Hats & shakers; which part to trust less | pass | 1 hover for the reason | "unsure" small, underline merges with the row line (U8-6) |
| P8-S3 | `split=rough`: can I still hear the kick? | pass | 2 taps; bands ready at once | "Low band" doesn't say kick without hover; tip says "WebGPU" (U8-7) |
| P8-S4 | Make drums before / after the split; A vs B per row; mute hats, solo kick, leave Ride empty | struggle | 2 taps per row switch, +1 for B | Kick row off on the tgheer loops; B doesn't follow the row (U8-2, U8-3) |

**Understood cold:** S1 yes ("Mute · Only this" appears as the pointer reaches the row; "splitting, N s left" explains the greyed headphones). S2: "unsure" noticed, its reason only on hover; "Hats & shakers" never read as hi-hat alone. S3: "rough" yes, "Low band" as kick no. S4: A's label yes on every row; why the kick is "off", no.

**Tooltips that gave the missing piece:** "unsure" (the why), "Low band" ("Mostly the kick…"), "for now" (the timing). Dotted underline visible on "rough split" and "for now"; nearly invisible on "unsure".

**What plays (dev hook correlation, 1.0 = exact):** Listen "Only this": kick 0.945–1.0, claps 0.88–1.0, hats 1.0 on all five loops; Mute Kick drops it to 0.0–0.04. Make A: each row plays its part (≥ 0.88, 5/5); before the split the whole drums (0.99). The loop never stopped during the split.

**Busy check:** Listen at rest 55 visible words (round 6: 71). Make with Kick open 132–149 without the sound shelf (round 6: 119): the 24-word "Six AM can't hear open hats, shakers or rides yet…" sentence and, on tgheer, the bleed line; "Six AM heard these" and the legend say the same thing twice. In Listen, chips like "Only Kick, Claps & snares ×" push the loop chip; at 1440 it wraps and the grid moves down 20 px.

## Findings
| ID | Severity | Where | What happened | Suggestion | Evidence |
| --- | --- | --- | --- | --- | --- |
| U8-1 | major | S1 | "Only this" on Claps while Kick is lit plays kick + claps; Hats then plays all three | a plain click switches to that part; ⇧-click adds | s1c-tgheer1-claps-after.png |
| U8-2 | major | S4, Kick row, tgheer1/2 | "Kick off · Probably the bass bleeding through"; B has no kick; Save blocked. Listen's kick is clean (1.0) | read Make's kick from the split kick part; "off" only when that part is near silent | s4b-tgheer1-ready.png, s4e-tgheer1-kick-B.png |
| U8-3 | major | S4, every row | A plays one drum, B plays the whole kit | on a drum row B plays that row of Mine, with a whole-kit toggle for both | s4e-tgheer1-kick-B.png |
| U8-4 | minor | S4 | fill-by-ear reason (24 words) on screen plus two "heard" labels | reason behind hover on the count; one "heard" label | s4w-tgheer1-1280x800.png |
| U8-5 | minor | S1 at rest | faint headphone ~2.3:1 contrast; Tab skips Mute | ≥ 3:1; Mute in the Tab order | s1-tgheer1-ready.png, s1e-tab-focus.png |
| U8-6 | minor | S2 | "unsure" 11 px, flush on the row border | 4 px room, or beside the name | s2-riesling2-unsure-zoom3x.png |
| U8-7 | minor | S3 | Low / Mid / High band don't say kick / claps / hats; tip says "WebGPU" | "Low band · mostly kick"; plain reason | s2-tgheer1-splitrough-1440-ready.png |
| U8-8 | polish | S1, S2 hover | "Claps & sna…", "Hats & shak…" cut by Mute / Only this | wrap controls or icons only | s2-tgheer2-1440-tip-3-hats.png |
| U8-9 | polish | S4 | "for now" → "Original kick" changes silently | short highlight on the A label | s4b-tgheer1-ready.png |
| U8-10 | polish | S1 vs S4 | Listen "Only this", Make "Solo" | one word | — |
| U8-11 | polish | `mode=make` | hydration mismatch (server Listen, client Make) | render the mode from the URL on the server | s4-tgheer1-00-open.png |

## Value
- **Earns its place:** Listen's "Only this" on each drum part answers OR7-1 in one tap; weekly use. The "splitting, N s left" countdown too.
- **Doesn't yet:** Make's A/B per drum (B and the kick-off rule block a like-for-like compare).
- **Would bring them back tomorrow:** stepping kick → clap → hats alone without un-tapping.

## Progress
Can see: which parts exist and how sure; per-row closeness; rows to fill. Can't see: which drums are already matched. Most valuable view to add: a three-dot strip (kick, clap, hats) on Make's Drums tab, each dot filling when that row passes a closeness bar or is saved.

## Top recommendations
1. "Only this" switches parts; ⇧-click adds (U8-1).
2. B plays the open row of Mine (U8-3).
3. Make's kick read from the split kick part; "off" only when truly empty (U8-2).
4. Fill-by-ear reason behind hover; one "heard" label (U8-4).
5. Room for "unsure"; "mostly kick" on the rough Low band (U8-6, U8-7).

## Method notes
- Simulated: the agent can't hear; "what plays" judged with dev hooks. Headless Chrome, WebGPU on. Cold-first approximated (pointer moved only to click).
- Network: GET only (loop WAV, model files); drum model fetched once then cached; never with `split=rough`.
- Sandbox artefacts, not findings: "Deck opening / Deck on"; on a first visit the four-part model (180 MB) downloads for ~20 s; Make's Mute / Solo persist per profile.
- Couldn't judge: real dropouts (E5); the `pad=8` outline (every lane is empty past the loop in the sandbox).
- Contrast: faint headphone ~2.3:1; status text 6.6–6.9:1; tooltip ~12:1; names 14.4–15:1.
- Testing-system: A's `innerText` includes its hidden tooltip; add a `labels()` variant without tooltips.
