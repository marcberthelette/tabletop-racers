---
type: spec
status: Specified
epic: "35"
updated: 2026-12-30
---
# Spec 35-03: track piece art files

**Status:** Specified — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** art assets
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium

## Outcome
Every track piece exists as an SVG file that looks like today's code-drawn piece.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times. The dotted course of an open table and the next-piece highlight stay code.

## Contract
Provides: [[spec-35-04-track-from-files]] draws from these files; [[spec-35-05-table-item-art]] extends the test. Needs: [[spec-35-01-car-art]] gives the plain-shapes rule and its test. Folder `src/assets/worlds/breakfast/`.

- One file per piece type, `piece-<type>.svg`, for `straight`, `curve`, `startFinish`, `start`, `finish`, `wideStraight`, `wideCurve`, `widen`, `outerTurn`, `innerTurn`, `wideStartFinish`, `jump`, `cross`, `junction`: unturned and not mirrored, road, raised edges and joint seams, no start or finish line.
- `viewBox="-0.125 -0.125 <cols+0.25> <rows+0.25>"`, where `cols` by `rows` is the piece's `sizeOf` at rotation 0; `width` and `height` are 256 pixels a tile.
- Lines, each its own file so it can be drawn again above spills: `line-start.svg`, `line-finish.svg` (chequered, used by `finish` and `startFinish`), `line-wide.svg`. Each has the view box of its piece.
- Shapes and colours are those the race draws today (`drawTile`, `drawWide`, `drawLine`, `jumpShapes`).

## Business rules
- The plain-shapes rule of [[spec-35-01-car-art]] holds.
- Where a road reaches a piece's side it runs 0.01 tile past it, so no hairline shows, at the width of the joining road.
- Each file is at most 10 KB.

## Decided by the agent
- The margin of 0.125 tile is there for anything that reaches past a piece's cells, and keeps sizes in whole pixels.
- The plain-shapes test allows `transform` and refuses `url(` in any attribute.
- The "Joins" test may limit road paths to a form it can read.
- A line turned 90 or 270 degrees may swap its chequer colours compared with today.
- Flipped and turned pieces reuse one file, mirrored then turned, as the data says.
- Seams are drawn at about 0.55 opacity, since the next piece's overrun covers one of the two seams of a joint.
- At a jump's ends the road is as wide as `jumpShapes` draws it (half width 0.30), and the "Joins" test expects that; raised edges run past a side with the road.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should the builder and track pictures take the race's look (seams, chequered finish line)? | Yes; one set of files |
| 2 | Should the specs list what they need from earlier ones? | Yes (epic review) |

## Acceptance scenarios
- **Complete.** Given the world folder, when the test reads it, then there is a file for every piece type and each line, with the right view box.
- **Joins.** Given each file, when the test checks the road at its open sides, then it meets the side at the road's width.
