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

## Outcome
The table, floor, spills, objects and decorations exist as SVG files that look like today's.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times.

## Contract
Provides: [[spec-35-06-table-items-from-files]] draws from these files. Needs: none. Folder `src/assets/worlds/breakfast/`. Sizes in tiles; `width` and `height` are 256 pixels a tile.

| File | View box | Use |
| --- | --- | --- |
| `table.svg` | `0 0 1 1.15` | repeated over the table |
| `floor.svg` | `0 0 1 1` | cream and red diamonds, repeated |
| `table-rim.svg` | `0 0 1 0.05` | repeated along each side |
| `table-shadow.svg` | `0 0 2 2` | the drop's soft shadow, stretched in nine slices with 0.8 borders |
| `spill-<type>.svg` | the box of the type's circles, from the spot's point | one for each of the 3 honey, 3 milk, 3 juice and 2 crumbs spot types |
| `cup.svg` | `-0.2 -0.2 0.4 0.4` | a juice cup |
| `loop.svg` | `-0.05 -0.05 0.1 0.1` | one loop of cereal |
| `boost-arrow.svg` | `-0.2 -0.2 0.4 0.4` | one arrow, pointing north |
| `pickup.svg` | `-0.15 -0.15 0.3 0.3` | the random boost |
| `prop-crumbs.svg`, `prop-spoon.svg`, `prop-juice.svg` | `-0.5 -0.5 1 1` | flat decoration |

Shapes and colours are those of `src/render/scene.js`, `src/render/items.js` and `BREAKFAST` in `src/game/worlds.js`.

## Business rules
- The plain-shapes rule of [[spec-35-01-car-art]] holds.
- A spill's outline stays inside 0.02 tile of the union of its circles, which is what the rules drive on.
- `table.svg` and `floor.svg` repeat with no visible join.

## Decided by the agent
- One file per spill type: there are only 11, and a shipped shape never changes.

## Acceptance scenarios
- **Complete.** Given the world folder, when the test reads it, then every file in the table exists with its view box.
- **Spill shape.** Given each spill file, when the test compares its outline with the spot type's circles, then it is within 0.02 tile.
