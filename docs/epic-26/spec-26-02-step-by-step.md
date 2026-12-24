---
type: spec
status: Specified
epic: "26"
updated: 2026-12-24
---
# Spec 26-02: step by step building

**Status:** Specified — 2026-12-23
**Epic:** [[epic-26]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: a building mode, with its rules (they cannot be tried apart)
**Guarded:** no

## Outcome
A player places the start line and builds a loop from it one piece at a time. A car shows where they are and which way they face, and only pieces that work there are offered.

## Out of scope
A driver's view (owner answer #2), A to B tracks, the game choosing pieces for the player, and dragging pieces while in this mode.

## Contract
Needs: [[spec-26-01-undo-redo]] gives this: each change to the grid made here is one step of its history. The mode keeps no position of its own: it is worked out from the tiles each time, so Undo and Redo move the car. It changes no saved or sent format.

## Business rules
- The road end is found by following the road from the start/finish in its driving direction to its first open end.
- A piece is offered only if one of its ends joins the road end (same width, facing cells), it lies inside the grid on empty cells, and after it the loop can still be closed with the pieces of the game.
- So from every offered piece there is a way, using offered pieces, back to the start.
- The loop is closed when the road end joins the back of the start/finish. The track then passes the lap check.

## Decided by the agent
- Entry: **Step by step** in the More panel. While on, the palette holds only the offered pieces and a **Done** button; Flip and Waypoints are hidden.
- With an empty grid the line under it says "Tap where the start goes". A tap places the start/finish, facing east, else south, west or north: the first way with room in front and behind. A cell with none says "No room for a start line here".
- While the start/finish is the only piece, tapping it turns it to the next way with room.
- The car stands at the road end, pointing into the next empty cell (two cells for a wide road), which is highlighted.
- Each offered piece is drawn turned and mirrored as it would land, so a left and a right curve are two choices (at most 9). Tapping one places it and moves the car on.
- A grid that already holds one unbroken road from a start/finish, with no other pieces, is continued from its end. Any other non-empty grid asks "Clear the grid and start again?" (Clear / Keep editing).
- Closing the loop says "Loop closed: ready to race" and turns the mode off.
- Done, Open, New track and Generate turn the mode off; Done keeps the pieces.
- If nothing can be offered (after an Undo or a continued grid), the line says "No way back from here: undo".
- The offered pieces for a position are worked out within 100 ms.
- The tap on an empty grid places the narrow start/finish; wide road is reached through a widening. A continued grid may already have a wide start/finish. No start/finish of either width is ever offered.
- Pieces behind the start/finish that the walk forward does not reach count as other pieces. A continued grid whose loop is already closed says "Loop closed: ready to race" and the mode stays off.
- Clearing the grid is its own history step, so Undo brings the old grid back.
- An Undo or Redo that leaves a grid the mode cannot continue, or closes the loop, turns the mode off and keeps the pieces.
- Back, Race and Delete track also turn the mode off; Save leaves it on. Generate turns it off only when a track is actually generated.
- While on, placed pieces cannot be tapped or dragged, except the lone start/finish.
- A tap places a piece only if it is still offered for the grid as it is, and taps on the choices are ignored for a moment after each placement, so a double tap places one piece.
- A piece whose loop the search cannot prove closable is not offered. The 100 ms covers all choices together and is held by a unit test on the worst grids.

## Acceptance scenarios
- **Place the start.** Given an empty grid in this mode, when the player taps a middle cell, then a start/finish is there with the car facing east and the next cell highlighted.
- **Turn it.** Given only the start/finish, when tapped, then the car faces the next way with room.
- **Corner.** Given an empty grid, when a corner cell is tapped, then nothing is placed and the message shows.
- **Add a piece.** Given an offered curve, when tapped, then it joins the road and the car is at its far end.
- **Edge.** Given a road end facing the grid's edge cell, then no piece that leads off the grid is offered.
- **No trap.** Given a piece that would cut the road end off from the start, then it is not offered.
- **Any route closes.** For many seeded runs that pick offered pieces at random, there is always a next piece until the loop closes, and the closed track passes the lap check.
- **Close.** Given one gap left, when the closing piece is tapped, then the mode turns off and Race is enabled.
- **Undo.** Given three added pieces, when Undo, then the last is gone and the car is back one.
- **Fits.** At 568 by 320, 9 choices and Done are on the screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/builder.md` says how the mode works
- [ ] `make check` passes
