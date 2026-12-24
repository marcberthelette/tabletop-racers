---
type: spec
status: Complete
epic: "26"
updated: 2026-12-24
---
# Spec 26-03: step by step building

**Status:** Complete — 2026-12-24
**Epic:** [[epic-26]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: a building mode on the builder screen
**Guarded:** no

## Outcome
A player places the start line and builds a loop from it one piece at a time. A car shows where they are and which way they face, and only pieces that work there are offered.

## Out of scope
A driver's view (owner answer #2), A to B tracks, the game choosing pieces for the player, and dragging pieces while in this mode.

## Contract
Needs: [[spec-26-02-offered-pieces]] gives this: `placeStart`, `turnStart` and `guide` in `src/game/guide.js`, which decide every position and choice. [[spec-26-01-undo-redo]] gives this: each change to the grid made here is one step of its history. The mode keeps no position of its own: it asks `guide` about the tiles each time, so Undo and Redo move the car. It changes no saved or sent format.

## Business rules
- Only the choices `guide` gives for the grid as it is can be placed.

## Decided by the agent
- Entry: **Step by step** in the More panel. While on, the palette holds only the offered pieces and a **Done** button; Flip and Waypoints are hidden.
- With an empty grid the line under it says "Tap where the start goes". A tap places the start; a cell with no room says "No room for a start line here".
- While the start/finish is the only piece, tapping it turns it.
- The car stands at the road end, pointing into the next cells, which are highlighted.
- Each offered piece is drawn turned and mirrored as it would land. Tapping one places it and moves the car on.
- A grid that reads `open` is continued from its end. `closed` says "Loop closed: ready to race" and the mode stays off. `other` asks "Clear the grid and start again?" (Clear / Keep editing).
- Closing the loop says "Loop closed: ready to race" and turns the mode off.
- Clearing the grid is its own history step, so Undo brings the old grid back.
- An Undo or Redo that leaves a grid that is not `open` or `empty` turns the mode off and keeps the pieces.
- Done, Back, Race, Open, New track and Delete track turn the mode off; Save leaves it on. Generate turns it off only when a track is actually generated. Done keeps the pieces.
- While on, placed pieces cannot be tapped or dragged, except the lone start/finish.
- Taps on the choices are ignored for a moment after each placement, so a double tap places one piece.
- With no choices, the line says "No way back from here: undo".
- With no choices and nothing to undo, the line says "No way forward: tap Done and move a piece".
- Entering the mode turns Flip and Waypoints off; picking it while on does nothing; so does a tap on an empty cell once the start is placed.
- A newer version of the track from the server turns the mode off, as Open does.
- Clear on an A to B grid also sets the mode to laps, in the same history step.
- The pause after a placement is 300 ms.
- While on, no piece is outlined as a problem, since an open road always has two. The line says "Pick the next piece", or "Tap the start to turn it, or pick a piece" while the start is the only piece.
- The pause also holds after placing or turning the start, so a double tap does not turn it straight away.
- The car is the player's own, on the last piece of the road.
- Back, New track and Delete track turn the mode off once confirmed, since the builder opens without it; Open turns it off once "Discard changes?" is answered, also when the picker is closed with Back.

## Acceptance scenarios
- **Place the start.** Given an empty grid in this mode, when the player taps a middle cell, then a start/finish is there with the car facing east and the next cell highlighted.
- **Turn it.** Given only the start/finish, when tapped, then the car faces the next way with room.
- **Corner.** Given an empty grid, when a corner cell is tapped, then nothing is placed and the message shows.
- **Add a piece.** Given an offered curve, when tapped, then it joins the road and the car is at its far end.
- **Clear first.** Given a grid with a stray piece, when Step by step is picked and Clear is tapped, then the grid is empty and the line asks for the start.
- **Close.** Given one gap left, when the closing piece is tapped, then the mode turns off and Race is enabled.
- **Undo.** Given three added pieces, when Undo, then the last is gone and the car is back one.
- **Fits.** At 568 by 320, 9 choices and Done are on the screen.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/builder.md` says how the mode works
- [x] `make check` passes

## Status notes
- Closed with the epic: never tried by a person on a real phone (the car and lit cells easy to see, the offered pieces recognisable, a loop built by tapping), accepted by the owner.
- The test of the Undo scenario with three added pieces was written at the close, after the code.
