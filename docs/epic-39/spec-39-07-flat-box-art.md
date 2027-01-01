---
type: spec
status: Complete
epic: "39"
updated: 2027-01-01
---
# Spec 39-07: flat cereal box drawings

**Status:** Complete — 2027-01-01
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** art assets: the drawings of the flat box
**Guarded:** no

## Outcome
Each theme has a drawing of the cereal box lying flat, its front up and its top end open, in all four directions.

## Out of scope
The loose cereal (it is drawn with the loop art there is), placing the box, and side or tilted views.

## Contract
Needs: the types and shapes of [[spec-39-06-flat-box-rules]]. Provides: [[spec-39-08-flat-box-builder]] draws these files.

- Files `object-flatbox-up.svg`, `object-flatbox-right.svg`, `object-flatbox-down.svg`, `object-flatbox-left.svg` in each of the 11 art folders under `src/assets/worlds/`, listed in `src/render/art.js`.
- A file's view box is the box plus 0.25 tile on each side, the spot at its middle; its width and height are 256 per tile, as the other objects' files ([[spec-39-02-object-art]]).
- The drawn body is exactly the solid box; only the open flaps and the shadow reach past it. No loose cereal outside the body.

## Business rules
- The name on it is CRUNCHY RINGS, made up: no real brand. The pixel theme has CRUNCHY only if two words do not fit.
- Writing is drawn as shapes: the files hold no text element and need no font.
- Each file is at most 20 KB, and each theme stays within the site's art budget.

## Decided by the agent
- The front, as the mock-up the owner approved in session: a red box; CRUNCHY over RINGS in the upper half; a bowl of cereal in milk below, a few rings round it; a darker edge along the right and the bottom for depth; at the open end two flaps splayed outward and the torn inner bag.
- The writing turns with the box: one design turned by quarter turns, in each theme's colours.
- Files for up and down are 499.2 by 640, for right and left 640 by 499.2.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 39 |
| 2 | How big is the flat box? | True size, 8 by 11 in: 1.45 by 2 tiles |
| 3 | What does the spilled cereal do? | Single pieces a racer can push |

## Acceptance scenarios
- **Complete.** Given each art folder, when listed, then it holds the four files at the view boxes above.
- **To scale.** Given a drawing, when measured, then its body matches the box within 0.01 tile (pixel theme: within one of its squares).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
