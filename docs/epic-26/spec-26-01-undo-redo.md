---
type: spec
status: Complete
epic: "26"
updated: 2026-12-24
---
# Spec 26-01: undo and redo

**Status:** Complete — 2026-12-24
**Epic:** [[epic-26]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: undo and redo in the builder
**Guarded:** no

## Outcome
In the builder, a player takes back an edit with one tap, and brings it back with another.

## Out of scope
Keyboard shortcuts, keeping the history after a reload, and undoing a save, a rename, a delete or a publish.

## Contract
Provides: [[spec-26-03-step-by-step]] builds on this. Every change a player action makes to the grid's tiles or mode is recorded as one step, so a piece added step by step is taken back by Undo with no code of its own. The history is a pure module in `src/game/` holding `{ mode, track }` states; it changes no saved or sent format.

## Business rules
- One step is one player action that changes the grid: placing, moving, turning, removing or flipping a piece, changing a waypoint, Generate, or changing the mode. An action that changes nothing records nothing.
- Undo then Redo gives back exactly the same tiles, turns, flips and waypoints.
- A new edit after Undo drops everything that could be redone.
- Undo and Redo never save, delete or send anything.
- A published removal of waypoints, once confirmed, cannot be undone: the history is cleared then.

## Decided by the agent
- Two buttons, ↶ (Undo) and ↷ (Redo), 44 pixels, at the left and right ends of the line under the grid; the side columns are full. The grid's cells stay 28 pixels at 568 by 320, and lose at most 2 pixels on other screens.
- Both are always shown, dimmed when there is nothing to do.
- The last 100 steps are kept.
- The history starts empty whenever a track is opened or a new one started (Open, New track, after Delete track). Save keeps it, and so does a test race from the builder.
- Undoing back to the saved tiles counts as no unsaved changes.
- Undo and Redo work while Flip or Waypoints is on, and leave it on (Waypoints turns off if the track can no longer be raced, as today).
- Generate still asks before replacing placed tiles, although Undo could bring them back.
- Only player actions are steps. A correction the builder makes itself to a published track's waypoints records nothing and clears the history.
- The history is cleared when the server accepts a published removal, including steps made while waiting; a refused removal keeps it.
- "Changes nothing" means the same edit (`sameEdit`) and the same mode.
- Undo and Redo count as edits, so a late server answer does not overwrite the grid. A newer version that reopens the track starts the history empty.
- Undo or Redo cancels a drag still held; both are ignored while a dialog or panel is open.
- The line under the grid is at least 44 pixels high; a long list of problems stays clear of the buttons.
- A list of problems too long for the line is cut off, never drawn over the buttons or the screen edge.
- Where screen height sets the cell size, the test of spec 07-03 now allows the 2 pixels above; before, it allowed none.

## Acceptance scenarios
- **Take back a piece.** Given an empty grid, when the player places a straight and taps Undo, then the grid is empty and Redo is offered.
- **Bring it back.** Given that, when the player taps Redo, then the straight is where it was.
- **Replaced pieces.** Given a piece dropped over two others, when Undo, then both are back as they were.
- **After Generate.** Given placed tiles replaced by Generate, when Undo, then the placed tiles are back.
- **New edit.** Given an undone step, when another piece is placed, then Redo is dimmed.
- **Another track.** Given some edits, when another track is opened, then both buttons are dimmed.
- **Saved.** Given a saved track with one edit, when Undo and then Back, then there is no "Discard changes?".
- **Published removal.** Given waypoints removed from your published track and confirmed, then Undo is dimmed.
- **Fits.** At 568 by 320, both buttons, the message and the whole grid are on the screen.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/builder.md` says what undo does
- [x] `make check` passes

## Status notes
- Closed with the epic: never tried by a person on a real phone (the two buttons readable and easy to hit), accepted by the owner.
- No test holds that Undo and Redo do nothing while a panel is open, or that the builder's own correction of a published track's waypoints clears the history.
