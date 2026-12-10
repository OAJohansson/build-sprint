# Wonty design system

**Status: v0, an inventory of what Wont (product 09, the web app) ships today.** Nothing here is
decided for Wonty yet. It is the baseline we review before choosing a direction (journal, 10 Dec).
Source: `apps/09-wont/src/app/wont.css` and `src/components/wonton.tsx`, exact values.

## The idea in one line

A miss is a comeback, not a reset. The board is a cream shelf of paper cards; each habit has a
steamer basket that fills with one wonton per kept day, and a day you came back after a miss gets
a winking matcha wonton instead of a red mark.

## Content fundamentals (voice)

- Plain, warm, short sentences in second person, never cheerleading: "It happens. Logging it
  honestly is the habit."
- Misses are named calmly and pointed forward: "Missing a day doesn't reset you." "Today counts."
- Habits are promises, written as if-then plans: "After my morning coffee, I will write one sentence."
- No exclamation marks, no emoji, no points or streak counts. Numbers are honest: "5 of last 7".
- Sentence case everywhere; the user's own words are never re-cased.

## Visual foundations

- **Colour:** one warm neutral family (`shelf`, `paper`, `wash`, `week`, `dough`) with `ink` for
  type and the one primary action. `matcha` is the only accent and only means comeback. There is
  no red anywhere (decision L24). Quiet text is always `muted`.
- **Type:** Bricolage Grotesque (Google Fonts, hosted), one family; 800 for titles with tight
  tracking (-0.03em), 700 for names and buttons, 400 for body.
- **Shape:** soft, rounded and flat: `radius-card` 20px on cards, `radius-control` 12px on
  controls, pills for chips. No shadows, no gradients, no borders on cards; depth comes only from
  paper on shelf.
- **Motion:** sparse. Press scales to 0.98 in 120ms; sheets slide in 280ms on
  cubic-bezier(0.32, 0.72, 0, 1); the one celebration is a new wonton dropping into the steamer
  (420ms, ease-out cubic-bezier(0.23, 1, 0.32, 1)). Reduced motion removes movement, keeps fades.
- **Layout:** one column, max 480px, 12px page padding, 44px minimum targets, safe-area insets.

## The mark and character

The wonton is a dough purse with a pinched top, two pleats and a fine `line` outline, drawn as SVG
paths (Logos group). Two states: **kept** (dough, eyes closed, content) and **comeback** (matcha,
winking). The app icon is the kept wonton on `ink`. It has no other poses, no colour variants
beyond these two, and no shading.

## Iconography

None beyond text glyphs: ⋯ for a card's menu, ✓ in a pressed toggle, ← for back. The wonton and
the steamer are the only pictures.

## Known gaps for Wonty (to review)

- The character is a mark, not yet a companion: one face, two states, no poses or expressions.
- The palette is calm and tasteful but very quiet for a character app; no colour for areas,
  celebrations or the world.
- Components are flat and minimal; no tactile depth (Duolingo's pressed buttons), no module cards
  (Finch), no illustration rules.
- Built for the web (CSS); Wonty is Expo / React Native, so tokens carry over, components get rebuilt.
