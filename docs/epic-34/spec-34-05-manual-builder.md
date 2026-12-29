---
type: spec
status: Built
epic: "34"
updated: 2026-12-29
---
# Spec 34-05: the manual builder with recent tiles

**Status:** Built — `make check` on the iPhone browser is owed to CI (2026-12-29)
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the manual builder's screen
**Guarded:** no

## Outcome
The manual builder shows the tiles used last and keeps the rest behind "...", so the grid has more room.

## Out of scope
Turning tiles off ([[spec-34-07-tiles-screen]]); new pieces.

## Contract
Needs: the track, history, Back and `#manual-tools` row of [[spec-34-04-builder-menu]]; `OPTIONAL_PIECES` of [[spec-34-03-tile-rules]].
Adds the Step by step button to this screen; it leaves More.
Provides, to [[spec-34-06-layer-editors]]: the grid as its own module, `src/ui/grid.js`, which draws the track on its table at its size, with cells of at least 20 pixels on Large, and follows taps and drags, handing them to the screen that is up.
Provides: the palette takes `off`, a `Set` of `OPTIONAL_PIECES`, empty until [[spec-34-07-tiles-screen]] supplies `piecesOff()`.
The screen keeps the grid, the palette, Back, Undo, Redo, Flip, Step by step, Race and the line of problems, and buttons to Waypoints, Obstacles and Generate (today's until [[spec-34-06-layer-editors]] and [[spec-34-08-generate-screen]] turn them into buttons that open those screens).

## Business rules
- The palette shows 8 pieces, or 6 where 8 do not fit with 44 pixel buttons, then "...". With no more on than it can show, there is no "...".
- "..." opens a panel of every piece that is on; tapping one puts it first in the palette and closes the panel.
- A piece placed on the grid moves to the front. Moving, turning, removing or Generate changes no order.
- The order is kept on the phone across reloads. A stored order that does not read, or names unknown or repeated pieces, is replaced by the first order.
- Step by step shows its offered pieces as today.
- On 568 by 320 a cell of a Large table is at least 20 pixels, and every button is on screen.

## Answered by the owner
- Only the last 6 or 8 used tiles show, the rest behind "..."; a used tile goes on top. The number is what fits a phone.

| Question | Answer |
| --- | --- |
| Epic review: who provides the grid the other editors share? | This spec |

## Decided by the agent
- A large table's cells may be 20 pixels; `docs/autoincluded/STYLE_GUIDE.md` notes the exception.
- A piece placed by Step by step counts; Undo, Redo and a refused drop change no order; the palette reorders after the drop.
- The "..." panel closes on Esc or a tap outside and ignores taps for 300 ms, as More does.
- A stored order that lacks a piece gets it at the end; with two tabs the last write wins; with no storage the order lasts the session.
- The first order: straight, curve, start/finish, wide road, wide bend, widening, jump, cross, then the rest.
- The palette is two columns of 44 pixels, so the grid has the room; 6 pieces show only on a screen lower than 244 pixels.
- Race stays on this screen; Back, Waypoints, Obstacles, Generate and Step by step share its right side.

## Acceptance scenarios
- **To the front.** Given Junction picked from "...", when it is placed, then it is first and the last shown piece has left the palette.
- **Kept.** Given an order, when the game is reloaded, then it is the same.
- **Large fits.** Given a Large table on 568 by 320, then cells are at least 20 pixels and nothing is off screen.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the screen tests came after the code)
- [x] The screen passes the layout test at all three sizes
- [x] `docs/current/` says how it works now
- [ ] `make check` passes
