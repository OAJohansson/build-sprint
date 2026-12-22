# Wonty roadmap

The one plan for Wonty and the source of the home page (roadmap, PRD, risks, decisions):
https://claude.ai/artifact/2LLXfYCiN1D2kD1UF8P37E. After a change here, in `prd.md`, `risks.md` or
`decisions.md`, run `node docs/products/09-wont/build-home.mjs` and republish `home.html` to that page.

Tasks: `[x]` done, `[~]` doing, `[ ]` to do, then who and when.

**Now:** Discovery. Edit the people, problems and jobs on the Miro board, and add the app finds.
**Launch target:** early February. The test and launch dates get set once the features are sorted.

## 1. Discovery
When: until 23 Dec (proposed)
Done when: The features are sorted into MVP, Later and No, and the one-page PRD is agreed.
- [x] Research behaviour change and other habit apps | Claude |
- [x] Choose the name, domain and first audience | Andreas |
- [x] Set up the Play Console account | Andreas |
- [~] Edit the people, problems and jobs on the Miro board | Andreas | 23 Dec
- [ ] Add app finds to the board: what you liked and why | Andreas | 23 Dec
- [ ] Pick the 3 to 5 essential jobs | Andreas | 23 Dec
- [ ] Sort the features into MVP, Later and No | Both | 23 Dec
- [ ] Settle the core loop and where AI helps | Both | 23 Dec
- [ ] Finish the one-page PRD | Both | 23 Dec
- [ ] Set the test and launch dates | Both | 23 Dec

## 2. Design
When: set after the feature cut
Done when: A few people have tried a clickable prototype and Andreas has approved the screens.
- [x] Agree on Wonty's look, his bowl and the icon | Both |
- [ ] List every screen the MVP needs | Both |
- [ ] Sketch all the screens simply | Claude |
- [ ] Pick one of three style tiles: colour, type and feel | Andreas |
- [ ] Design the key screens, with the Wonty poses they need | Both |
- [ ] Try a clickable prototype with 3 to 5 people | Andreas |
- [ ] Approve the screens on the design canvas | Andreas |
- [ ] Lock the colours, type and components | Claude |
- [ ] Agree a one-page plan for finding users: who, where and what to post | Both |
- [ ] Open Wonty's Instagram account and share the first posts | Andreas |

## 3. Build the MVP
When: set after the feature cut
Done when: The MVP works from start to finish on an Android phone.
- [ ] Set up the app, its own code repository and the database | Claude |
- [ ] Build sign-in, consent, sync, export and account deletion, and check nobody can see anyone else's data | Claude |
- [ ] Build the MVP features, one job at a time | Claude |
- [ ] Rewrite Wonty's lines in your own voice | Andreas |
- [ ] Design and build the wonty.app page: what Wonty is and a tester sign-up | Both |
- [ ] Write the privacy policy and an account deletion page, live on wonty.app | Both |
- [ ] Add basic usage numbers and crash reports, so we can tell if it works | Claude |
- [ ] Keep posting, and invite followers to test | Andreas |
- [ ] Use it daily on your own phone | Andreas |

## 4. Closed test
When: set after the feature cut; allow about 3 weeks
Done when: At least 12 testers have been opted in for 14 days in a row.
- [ ] Find at least 12 testers, starting during design | Andreas |
- [ ] Write the store listing, using the words people search for | Both |
- [ ] Write the test instructions | Both |
- [ ] Fill in Google's app forms: data safety, content rating and a test login | Both |
- [ ] Send the first build to Google (review can take 7 days or more) | Both |
- [ ] Run the test for 14 days | Andreas |
- [ ] Ask testers what they'd miss most, and what they'd pay for | Andreas |

## 5. Fix
When: during and after the test; allow about 1 week
Done when: Every must-fix is done or knowingly cut, and Google has granted production access.
- [ ] Sort tester feedback into must-fix and later | Both |
- [ ] Fix the must-fixes | Claude |
- [ ] Agree the pricing approach: what stays free and what could be paid later | Both |
- [ ] Apply for production access (review usually takes 7 days or less) | Andreas |

## 6. Launch
When: early February (target)
Done when: Wonty is live on Google Play.
- [ ] Finish the store images and logo | Both |
- [ ] Send the public release to Google (review can take 7 days or more) | Andreas |
- [ ] Agree the launch-week plan: where to share it and when | Both |
- [ ] Publish and share it | Andreas |

## How we stay on track
- Every step gets a time limit before it starts. When it runs out: ship it, cut scope, or knowingly give it more time.
- Each session starts with where we are and what's over its limit.
- 15 minutes every Sunday: what moved, what's next, what's late, and any risk that changed.
