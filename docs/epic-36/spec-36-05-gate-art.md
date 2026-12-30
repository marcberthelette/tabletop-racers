---
type: spec
status: Built
epic: "36"
updated: 2026-12-30
---
# Spec 36-05: gate art files

**Status:** Built — `make check` runs with the rest of the epic — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** art assets
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Haiku · Effort: low · Size: small

## Outcome
The gate is SVG files a theme can replace.

## Out of scope
Drawing them ([[spec-36-06-gate-drawing]]), better art, and the number badge, which is interface.

## Contract
Needs: [[spec-35-01-car-art]], [[spec-35-02-car-from-files]] and [[spec-35-03-track-art]], and the folder's list as [[spec-35-04-track-from-files]] and [[spec-35-06-table-items-from-files]] leave it. Folder `src/assets/worlds/breakfast/`, `width` and `height` 256 pixels a tile (fractions allowed), under the rules of [[spec-35-01-car-art]] (plain shapes) and the folder limit of [[spec-35-02-car-from-files]]; the three names join that folder's list in `src/render/art.js`. Provides to [[spec-36-06-gate-drawing]] and [[spec-36-07-gate-builder]]:

| File | View box | Use |
| --- | --- | --- |
| `gate-bar.svg` | `0 0 1 1` | the chequered bar, 2 rows of 12 squares, `#ffffff` and `#1d2129`; stretched over the gate's width and the bar's height; `#ffffff` takes the colour |
| `gate-post.svg` | `0 0 0.13 1` | one post, foot at the bottom, stretched along the post: `#1d2129`, with a `#3b414d` band from x 0.02 to 0.11 |
| `gate-foot.svg` | `-0.09 -0.09 0.18 0.18` | the round foot on the table: a circle of radius 0.085, `#2c3036` |

## Business rules
- Only the bar's `#ffffff` is recoloured, by tinting the whole file: the dark squares stay nearly black. This is the one recoloured file allowed a second colour.
- Posts and feet keep their colours whatever the gate's.
- The finish banner uses the same files, drawn bigger: no file of its own.

## Decided by the agent
- Each file is at most 10 KB; the squares may stretch out of square on wide gates.
- The ground line and shadow are drawn by code, as their shape follows the road's width.
- Built after [[spec-35-03-track-art]], whose plain-shapes test it extends.
- The bar is 24 `rect`s filling its view box, a dark one at the top left; the test allows the second colour by that file's name only.
- The post's band runs its full height.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Which look? | Mock C, a slim chequered bar on two posts |

## Acceptance scenarios
- **Complete.** Given the world folder, then the three files exist with their view boxes and hold plain shapes in the colours above only, the bar 24 squares.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
