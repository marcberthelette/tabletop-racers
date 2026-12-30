---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-05: gate art files

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** art assets
**Guarded:** no

## Outcome
The gate is SVG files a theme can replace.

## Out of scope
Drawing them ([[spec-36-06-gate-drawing]]), better art, and the number badge, which is interface.

## Contract
Folder `src/assets/worlds/breakfast/`, under the rules of [[spec-35-01-car-art]] (plain shapes) and the folder limit of [[spec-35-02-car-from-files]]. Provides to [[spec-36-06-gate-drawing]] and [[spec-36-07-gate-builder]]:

| File | View box | Use |
| --- | --- | --- |
| `gate-bar.svg` | `0 0 1 1` | the chequered bar, 2 rows of 12 squares, `#ffffff` and `#1d2129`; stretched over the gate's width and the bar's height; `#ffffff` takes the colour |
| `gate-post.svg` | `0 0 0.13 1` | one post, foot at the bottom, stretched along the post |
| `gate-foot.svg` | `-0.09 -0.09 0.18 0.18` | the round foot on the table |

## Business rules
- The files look like mock C of the design.
- The finish banner uses the same files, drawn bigger: no file of its own.

## Decided by the agent
- The ground line and shadow are drawn by code, as their shape follows the road's width.
- Built after [[spec-35-03-track-art]], whose plain-shapes test it extends.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Which look? | Mock C, a slim chequered bar on two posts |

## Acceptance scenarios
- **Complete.** Given the world folder, then the three files exist with their view boxes and hold plain shapes only.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
