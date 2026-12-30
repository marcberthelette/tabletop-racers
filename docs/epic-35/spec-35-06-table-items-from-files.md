---
type: spec
status: Complete
epic: "35"
updated: 2026-12-30
---
# Spec 35-06: table, floor and items drawn from the art files

**Status:** Complete — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** frontend
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium

## Outcome
The table, floor, spills, cups, cereal, boosts and decorations are drawn from the files of 35-05.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times.

## Contract
Needs: [[spec-35-05-table-item-art]] gives the files; [[spec-35-02-car-from-files]] gives the loader, `artSvg` and `artTexture`. Provides: none. Built after [[spec-35-04-track-from-files]].

- Table and floor: the file's art is repeated when the scene is built, by whatever keeps today's frame count (shared vector shapes or shared textures). The floor's cream stays the clear colour.

- A spill, cup, loop or pickup is placed with its origin on its point. A decoration is placed and turned as `placeProps` says.
- A speed boost pad is two `boost-arrow.svg` (`boost-arrow-wide.svg` on wide road; on `widen`, whichever is nearer the road's width at that point), at 0.38 and 0.62 along its piece's road, turned to the road's direction there; with no race direction, both upright, 0.12 tile above and below the middle; these are `boost-arrow.svg` on any road.

## Business rules
- This spec adds the table, floor and item files to the loader's list for `worlds/breakfast`.
- Objects still move as the rules say and are never redrawn from shapes; loops share one texture.
- Spills stay clipped at the table's edge and under the lines, tyre marks, highlight and cars.
- Confetti, headlight beams, lamp glow, tyre marks, the next-piece highlight and the dotted course are the only drawings left in code on the table.
- A world's colour data that no drawing reads any more is removed.

## Decided by the agent
- Textures are rasterised at 512 pixels a tile, so nothing is blurrier than today on a tall screen.
- On a curve an arrow is straight, where today its arms bend with the road.
- No tiling sprite: it drew solid red and painting the whole floor slowed driving by a third (A-071).
- Table, floor, rim and shadow files are used by the race; pictures and the builder keep the flat table colour.
- The `table`, `rim` and prop `kind` and `radius` data stay; only what nothing reads is removed. Shared textures survive a scene rebuild.
- Contrast and floor-colour tests read the files or check pixels, so none is weakened.
- `docs/current/look.md` describes the art folders, and its line "no image files" goes.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should there be one shared function that makes race textures (512 pixels a tile, mipmaps)? | Yes (epic review) |
| 2 | With no race direction, which boost arrow on wide road? | The narrow one (epic review) |
| 3 | Where do the floor's cream and the pictures' table colour live? | In world data; a theme sets them too (epic review) |
| 4 | Who adds file names to the loader's list? | 35-04 the track files, 35-06 the rest; a test compares list and folder (epic review) |

## Acceptance scenarios
- **Same look.** Given a track with every item on each of the three table sizes, when raced, then it looks as before (before and after pictures).
- **Pictures.** Given the same track, when its picture and the builder are shown, then the items are where they were.
- **Swap.** Given a changed `table.svg`, when built, then the race shows it.
- **Speed.** Given an open table with cereal, when raced, then no object or texture is made per frame; frames drawn in 2 seconds on the emulator, before and after, are in the pull request.

## Accepted without formal verification
Accepted by the owner on 2026-12-30, when the epic closed.
- Same look: not compared on all three table sizes; no before and after pictures in the pull request.
