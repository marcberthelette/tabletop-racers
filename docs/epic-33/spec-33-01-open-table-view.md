---
type: spec
status: Complete
epic: "33"
updated: 2026-12-27
---
# Spec 33-01: the open table in the builder

**Status:** Complete — 2026-12-27
**Epic:** [[epic-33]]
**Pass:** later: changes the shipped builder
**Deliverable:** frontend: the Road / Table switch and the builder's open table drawing
**Guarded:** no

## Status notes
Not tried by a person on a real phone: telling the pieces of an open table apart by their rings. Accepted by the owner when the epic closed, 2026-12-27.

## Outcome
The player switches between road and open table on the builder screen, and every piece, in the palette and on the grid, changes to match.

## Out of scope
The race, the track pictures, the saved format and the check, which stay as they are ([[spec-30-02-driving]], [[spec-30-04-drawing]]).

## Contract
Needs: nothing new. `track.open` and `setOption(track, "open", on)` exist ([[spec-30-05-builder]]).
Provides: [[spec-33-02-generator-extras]] and [[spec-33-04-obstacle-button]] rely on the grid drawing any track in the style of its `open`.
`src/game/objects.js` exports the loops that line an open table's course, so the builder draws them where the race puts them.

## Business rules
- A two-part control on the builder screen, **Road** and **Table**, shows which is on. A tap on the other one is one edit, as the More switch is today: Undo, Save and the track's id follow it.
- The "Open table" button leaves More; "Random boosts" stays.
- On Table, no piece has a dark road, in the palette, the grid, a dragged piece and step by step's offered pieces. Each shows the cereal loops along its borders, and the start or finish line where it has one. A jump keeps its ramps.
- The grid's loops lie where the race puts them.
- The switch moves, turns, adds and removes no piece; spots, boost pads and waypoints stay.
- Problem outlines, waypoint flags, Flip and dragging work the same on both.
- Opening a track, Undo and Redo show the control and the pieces of that track.
- The control and every other builder button fit 568 by 320, each target at least 44 pixels.

## Decided by the agent
- The labels are "Road" and "Table", not "Open": the screen already has an Open button.
- The control sits in the right column; if the height needs it, Back and Open share a row.
- The builder draws cereal rings like the race, not the small dots of the track pictures.
- It works while editing obstacles and waypoints too.
- New track starts on Road, as today.
- `src/game/objects.js` exports its `edgeLoops(track)`, in track coordinates.
- The grid's loops are one layer over the table, under the spots; a palette, dragged or offered piece draws the loops of a one-piece track.
- The control works during step by step too. The palette and every cached picture are redrawn when it changes.
- Back and Open share a row, and the right column keeps its width.
- The builder draws each ring 2.4 times the race's size, in the same place, to show in a 24 pixel cell.

## Acceptance scenarios
- **Switch.** Given a lap on the grid, when Table is tapped, then no piece shows road, each shows cereal, and Race stays enabled.
- **Palette.** Given Table, then every palette piece and a dragged one show cereal and no road.
- **Undo.** Given Table just tapped, when Undo, then the road and the control return.
- **Open a track.** Given a saved open table track, when opened, then Table is on.
- **Small screen.** Given 568 by 320, then every button is on the screen and at least 44 pixels.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[builder]] and [[look]] in `docs/current/` describe it
- [x] `make check` passes
