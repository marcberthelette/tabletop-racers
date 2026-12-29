---
type: spec
status: Built
epic: "34"
updated: 2026-12-29
---
# Spec 34-06: the waypoint and obstacle screens

**Status:** Built — `make check` on the iPhone browser is owed to CI (2026-12-29)
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: waypoints and obstacles each get a screen
**Guarded:** no

## Outcome
Waypoints and Obstacles are buttons on the builder menu and the manual builder, each opening its own screen with only its tools.

## Out of scope
New obstacle kinds; any change to what waypoints or obstacles do.

## Contract
Needs: the grid, `src/ui/grid.js`, of [[spec-34-05-manual-builder]]; the track, history, Back and the `#builder-tools` and `#manual-tools` rows of [[spec-34-04-builder-menu]].
Provides: `openWaypoints()`, `openObstacles()`, also used by [[spec-34-08-generate-screen]].
The manual builder's flag and droplet mode buttons become buttons that open these screens.

## Business rules
- Both buttons are dimmed while the track cannot be raced.
- When Undo or Redo reaches a track that cannot be raced, the screen stays, its tools are off and a line says why; Undo, Redo and Back still work.
- Waypoints: the grid, Back, Undo and Redo; a tap works as today, published tracks included, and Save is on the builder menu.
- Obstacles: the six kinds, the grid, Back, Undo, Redo and Generate obstacles; spots and boost pads behave as today.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Undo reaches a track that cannot be raced: what then? | Stay, tools off, say why; Redo and Back still work |
| 2 | Epic review: who provides the shared grid? | [[spec-34-05-manual-builder]]; this spec reuses it |

## Decided by the agent
- Back, Undo and Redo cancel a held drag; Esc acts as Back, or closes an open panel; reopening a screen adds no second listeners.
- Waypoint taps are ignored while an author is being asked. The tools return as soon as the track can be raced again.
- Obstacles keeps the Amount panel; both screens have a message line for refusals.
- Waypoints asks who a published track's author is, as the flag does today, and drops an answer that comes after leaving.
- The grid and its touch handling are shared with the manual builder. Waypoints shows spots and ignores taps on them; Obstacles shows no flags.
- A large table's cells are at least 20 pixels at 568 by 320.
- The owner's "navigation" editor is the waypoint editor, and its button reads Waypoints.
- Waypoints, obstacles and the manual builder are one page section, told apart by the tool it shows.

## Acceptance scenarios
- **Waypoint.** Given a closed lap, when Waypoints is opened and a tile tapped, then its waypoint is removed.
- **Obstacle.** Given the obstacle screen, when empty table is tapped with Milk, then a milk spot shows on the menu's picture after Back.
- **Unraceable.** Given an open road, then both buttons are dimmed.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the screen tests came after the code)
- [x] The screens pass the layout test at all three sizes
- [x] `docs/current/` says how it works now
- [ ] `make check` passes
