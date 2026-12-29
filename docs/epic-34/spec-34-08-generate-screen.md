---
type: spec
status: Built
epic: "34"
updated: 2026-12-29
---
# Spec 34-08: the Generate screen

**Status:** Built — `make check` on the iPhone browser is owed to CI (2026-12-29)
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: a screen like the Race screen, for generating
**Guarded:** no

## Outcome
Generate, on the builder menu and the manual builder, opens a screen with a large view of the track, a Length choice and a Generate button, and buttons to Tiles, Manual builder, Waypoints and Obstacles.

## Out of scope
Saving or racing from this screen; new generator choices.

## Contract
Needs: `tableSize` of [[spec-34-01-table-size-format]], `openManualBuilder()` and `tableSvg(track)` of [[spec-34-04-builder-menu]], `generateLap` (called with road `both` and extras) and `lengthsFor` of [[spec-34-03-tile-rules]], `piecesOff()` and `openTiles()` of [[spec-34-07-tiles-screen]], `openWaypoints()` and `openObstacles()` of [[spec-34-06-layer-editors]], the track of [[spec-34-04-builder-menu]].
Provides `openGenerate()`, on `#builder-tools` and `#manual-tools`. The Generate panel with Road and Extras goes.

## Business rules
- Generate makes a lap on the chosen table and draws it in the same screen.
- It asks "Replace the tiles on the grid?" in the same cases as today, is one undo step, and keeps the switches and drops the spots as today.
- Length offers Small, Medium, Long; a length the table does not offer is dimmed, and the longest offered is used.
- The length chosen is kept; a stored road or extras choice is ignored.
- Back returns to the screen that opened it; Tiles, Waypoints and Obstacles return here; Manual builder's Back returns to the builder menu.
- Waypoints and Obstacles are dimmed while there is no raceable track.
- Everything is on screen at 568 by 320.

## Answered by the owner
| Question | Answer |
| --- | --- |
| Road and Extras? | Removed; the Tiles screen decides |
| Does the manual builder also have Generate? | Yes, on both it and the menu |
| Epic review: who builds the picture of the whole table? | [[spec-34-04-builder-menu]]; this spec reuses it |

## Decided by the agent
- Opening the screen generates nothing; only its own Generate does.
- The view is the whole table, unfinished tracks included, with problems and messages under it. Esc acts as Back.
- A length is kept when tapped; on Small a kept Long shows as Medium and stays Long for bigger tables.
- The screen has no Race, Save or Undo: they are one Back away.
- Table size and Road / Table are set on the builder menu, not here.

## Acceptance scenarios
- **Generate.** Given an empty grid, when Generate is tapped, then a track shows.
- **Ask first.** Given placed tiles, then it asks before replacing them.
- **Small table.** Given Small, then Long is dimmed.
- **Tiles and back.** Given this screen, when Tiles then Back are tapped, then this screen shows.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the screen tests came after the code)
- [x] The screen passes the layout test at all three sizes
- [x] `docs/current/` says how it works now
- [ ] `make check` passes
