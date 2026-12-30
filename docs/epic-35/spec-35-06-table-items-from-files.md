---
type: spec
status: Specified
epic: "35"
updated: 2026-12-30
---
# Spec 35-06: table, floor and items drawn from the art files

**Status:** Specified — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** frontend
**Guarded:** no

## Outcome
The table, floor, spills, cups, cereal, boosts and decorations are drawn from the files of 35-05.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times.

## Contract
Needs: [[spec-35-05-table-item-art]] gives the files; [[spec-35-02-car-from-files]] gives the loader. Provides: none.

- A spill, cup, loop or pickup is placed with its origin on its point. A decoration is placed and turned as `placeProps` says.
- A speed boost pad is two `boost-arrow.svg` (`boost-arrow-wide.svg` on wide road; on `widen`, whichever is nearer the road's width at that point), at 0.38 and 0.62 along its piece's road, turned to the road's direction there; with no race direction, upright in the middle.

## Business rules
- Objects still move as the rules say and are never redrawn from shapes; loops share one texture.
- Spills stay clipped at the table's edge and under the lines, tyre marks, highlight and cars.
- Confetti, headlight beams, lamp glow, tyre marks, the next-piece highlight and the dotted course are the only drawings left in code on the table.
- A world's colour data that no drawing reads any more is removed.

## Decided by the agent
- Textures are rasterised at 512 pixels a tile, so nothing is blurrier than today on a tall screen.
- On a curve an arrow is straight, where today its arms bend with the road.
- The floor's and table's repeat is done by the engine's tiling sprite.
- `docs/current/look.md` describes the art folders, and its line "no image files" goes.

## Acceptance scenarios
- **Same look.** Given a track with every item on each of the three table sizes, when raced, then it looks as before (before and after pictures).
- **Pictures.** Given the same track, when its picture and the builder are shown, then the items are where they were.
- **Swap.** Given a changed `table.svg`, when built, then the race shows it.
- **Speed.** Given an open table with cereal, when raced, then the frame-time check that exists today still passes.
