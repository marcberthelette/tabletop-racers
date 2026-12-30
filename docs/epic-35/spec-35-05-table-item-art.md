---
type: spec
status: Specified
epic: "35"
updated: 2026-12-30
---
# Spec 35-05: table, floor and item art files

**Status:** Specified — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** art assets
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium

## Outcome
The table, floor, spills, objects and decorations exist as SVG files that look like today's.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times.

## Contract
Provides: [[spec-35-06-table-items-from-files]] draws from these files. Needs: [[spec-35-03-track-art]] gives the plain-shapes test this extends; [[spec-35-02-car-from-files]] gives the folder's size limit. Folder `src/assets/worlds/breakfast/`. Sizes in tiles; `width` and `height` are 256 pixels a tile (fractions allowed).

| File | View box | Use |
| --- | --- | --- |
| `table.svg` | `0 0 1 1.15` | repeated over the table |
| `floor.svg` | `0 0 1 1` | the red diamonds only, on transparent (the cream is the screen's clear colour, A-071), repeated |
| `table-rim.svg` | `0 0 1 0.05` | repeated along each side |
| `table-shadow.svg` | `0 0 2 2` | the drop's soft shadow, stretched in nine slices with 0.8 borders; it covers the table grown by 0.5 on each side, its middle 1 by 1 being the table |
| `spill-<type>.svg` | the box of the type's circles, from the spot's point | one for each of the 3 honey, 3 milk, 3 juice and 2 crumbs spot types |
| `cup.svg` | `-0.2 -0.2 0.4 0.4` | a juice cup |
| `loop.svg` | `-0.05 -0.05 0.1 0.1` | one loop of cereal |
| `boost-arrow.svg` | `-0.25 -0.2 0.5 0.4` | one arrow on narrow road, pointing north, ±0.135 across and ±0.09 along |
| `boost-arrow-wide.svg` | `-0.5 -0.2 1 0.4` | one arrow on wide road, pointing north, ±0.405 across and ±0.09 along |
| `pickup.svg` | `-0.15 -0.15 0.3 0.3` | the random boost |
| `prop-crumbs.svg`, `prop-spoon.svg`, `prop-juice.svg` | `-0.5 -0.5 1 1` | flat decoration |

Shapes and colours are those of `src/render/scene.js`, `src/render/items.js` and `BREAKFAST` in `src/game/worlds.js`.

## Business rules
- The floor's cream and the flat table colour of pictures and the builder stay world data in `src/game/worlds.js`; a theme sets them with its files.
- The plain-shapes rule of [[spec-35-01-car-art]] holds.
- A spill's outline stays inside 0.02 tile of the union of its circles, which is what the rules drive on.
- `table.svg` and `floor.svg` repeat with no visible join.

## Decided by the agent
- One file per spill type: there are only 11, and a shipped shape never changes.
- `floor.svg` has red quarter-diamonds in its corners and nothing in the middle, repeated from a whole-tile point.
- `table-rim.svg` has its light line at the top: used unrotated for the top and bottom, turned -90 degrees for the sides.
- The spill test reads a spill file's first shape as its outline and checks the 0.02 limit both ways.
- The files pass the plain-shapes test of 35-03 and count toward the folder limit of 35-02.
- Arrows with no race direction use the file's ±0.135 across.
- Each file is at most 20 KB; every crumbs dot lies inside its view box.
- `table.svg` leaves out the faint edge line, which the rim hides; the table shadow keeps today's three flat bands.
- Built after [[spec-35-03-track-art]], whose plain-shapes test it extends.
- 35-06 scales the textures so the table repeats at exactly 1.15 tiles and the rim at 0.05.
- A spill's first shape is a `path` of `M`, `L` and `Z` only; `table.svg` holds the table's colour and grain; opacity is an attribute, never `style`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should boost arrows stay wider on wide road? | Yes; a second file, `boost-arrow-wide.svg` |
| 2 | May boost arrows on large pieces and `widen` use one fixed size instead of today's longer ones? | Yes |
| 3 | With no race direction, which boost arrow on wide road? | The narrow one (epic review) |
| 4 | Where do the floor's cream and the pictures' table colour live? | In world data; a theme sets them too (epic review) |
| 5 | Should the specs list what they need from earlier ones? | Yes (epic review) |

## Acceptance scenarios
- **Complete.** Given the world folder, when the test reads it, then every file in the table exists with its view box.
- **Spill shape.** Given each spill file, when the test compares its outline with the spot type's circles, then it is within 0.02 tile.
