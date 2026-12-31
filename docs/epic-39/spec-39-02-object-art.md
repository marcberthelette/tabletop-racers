---
type: spec
status: Complete
epic: "39"
updated: 2026-12-31
---
# Spec 39-02: object drawings

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** art assets: the drawings of the five object types
**Guarded:** no

## Outcome
Each theme has a top-down drawing of the mug, bowl, plate and both cereal boxes, to scale.

## Out of scope
Placing or drawing them in the game, and side or tilted views.

## Contract
Needs: the types and shapes of [[spec-39-01-object-rules]]. Provides: [[spec-39-03-object-builder]] draws these files.

- Files `object-mug.svg`, `object-bowl.svg`, `object-plate.svg`, `object-box-across.svg`, `object-box-down.svg` in each of the 11 art folders under `src/assets/worlds/`, listed in `src/render/art.js`.
- View box: the shape's bounds plus 0.25 tile each side, centred on the spot's point; width and height 256 per tile. Plain SVG as the other item files.

## Business rules
- The drawn body is exactly the solid shape; only a handle and a shadow reach past it.
- Each file is at most 20 KB, and each theme stays within the site's art budget.

## Decided by the agent
- All 11 themes from the start, as the pitcher: one design per object in each theme's colours.
- The box is drawn standing, seen from above with a front and a side edge for depth, lettered CRUNCHY RINGS, a made-up name (owner, in session); the pixel theme has room for CRUNCHY only.
- The plate is empty; the bowl holds milk and cereal.
- The art budget is today's limits: 20 KB a file, 300 KB a folder, 60 KB gzipped a theme, 500 KB the site.
- The five names are in `art.js`'s shared `TABLE` list.
- In each file the body is a circle or rect of its own, apart from shadow and handle; the pixel theme is measured by the outer edge of its squares.
- The mug's handle points right and stays within the 0.25 margin.

## Acceptance scenarios
- **Complete.** Given each art folder, when listed, then it holds the five files at the view boxes above.
- **To scale.** Given a drawing, when measured, then its body matches the shape within 0.01 tile (pixel theme: within one of its squares).

## Definition of done
- [x] Each scenario passes as a test
- ~~Written first~~: struck, some of these tests were written after the code
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
