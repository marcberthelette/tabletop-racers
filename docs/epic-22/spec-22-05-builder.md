---
type: spec
status: Complete
epic: "22"
updated: 2026-12-23
---
# Spec 22-05: builder

**Status:** Complete — 2026-12-23
**Epic:** [[epic-22]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the frontend for making wide tracks: the palette, placing, turning and flipping

## Outcome
A player builds a wide track from the palette, flips pieces for left or right, saves it, races it and shares it.

## Out of scope
Wide pieces in Generate; wide start and finish pieces.

## Contract
Needs: [[spec-22-01-piece-format]] gives `place`, `move`, `remove`, `turn`, `flip`, `tileAt`, `footprint`, `sameEdit`, `checkTrack`'s problem cells and the `T2` code that Share writes; [[spec-22-02-race-rules]] gives the test drive; [[spec-22-04-drawing]] gives `tileSvg` and saving.
Provides: none.

## Business rules
- The palette holds ten pieces: the five of today and pictures 1, 2, 3, 5 and 6, in two columns. A Flip button and the waypoint button sit under them.
- Flip is a mode like waypoints: while it is on, a tap on a piece mirrors it. One mode at a time.
- A dragged piece shows at its full size under the finger and lands on the cells under it, kept inside the grid. It replaces every piece it overlaps; dragged off the grid it is removed.
- A tap turns a piece a quarter turn. If the turned footprint would leave the grid it shifts inside; if it would overlap another piece it does not turn and says "No room to turn".
- Flipping a piece that looks the same mirrored changes nothing and says "This piece looks the same flipped".
- A flip or turn is an unsaved change, and problem cells outline the whole footprint.
- Everything is on the screen at 568 by 320, grid cells no smaller than 28 pixels and buttons at least 44.

## Decided by the agent
- Two palette columns, not pages: every piece stays one touch away.
- Flip is a mode button, so no piece needs to be selected first.
- A turn never removes another piece.
- At 568 wide the side column stays 96 and the palette is two 44-pixel buttons with a 4-pixel gap and no padding, giving 28-pixel cells; the test that expects 29 changes to 28.
- Flip and the waypoint button sit side by side in one row: stacked, they do not fit.
- A dragged piece is centred on the finger and snaps to the nearest top-left cell, whichever cell was grabbed. It is off the grid when the finger is.
- Flipping a curve says "Turn this piece instead"; the other pieces that cannot flip say "This piece looks the same flipped".
- Flip mode rests the palette as waypoint mode does, is always offered, and is turned off by Generate, New track and Open.
- A new piece from the palette is unflipped; a moved piece keeps its flip.
- The "No room" blocking piece is below the wide straight's left cell, because a turn keeps the top-left cell.
- The redraw checks for grid cells and the dragged piece include `flip`.

## Acceptance scenarios
- **Build.** Given an empty grid, when a lap with every new piece is dragged, turned and flipped, then Race is enabled and the lap can be driven.
- **Replace.** Given two narrow pieces, when a wide turn is dropped over them, then only the wide turn is there.
- **No room.** Given a wide straight with a piece below it, when tapped, then it stays and says "No room to turn".
- **Save and share.** Given that lap, then Save keeps it and Share gives a `T2` link that opens the same track.
- **Small phone.** Given 568 by 320, then the palette, grid and side buttons are all on screen.

## Definition of done
- ~~Each scenario passes as a test, written first~~ → accepted: the owner accepted on 2026-12-23 that tests exist and pass, but not all were seen failing first
- [x] [[builder]] in `docs/current/` describes it
- [x] `make check` passes

## Status notes

The rules tests came first; the browser tests of the builder screen were written after the screen; the owner accepted that.
