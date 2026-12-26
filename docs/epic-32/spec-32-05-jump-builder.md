---
type: spec
status: Complete
epic: "32"
updated: 2026-12-26
---
# Spec 32-05: jump in the builder

**Status:** Complete — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the builder's screen for the jump, with its offer in step-by-step mode (`src/game/guide.js`)
**Guarded:** no

## Outcome
A player drags a jump onto the grid, turns it, lays a road through its gap and races it.

## Out of scope
Choosing the gap's length.

## Contract
Needs: [[spec-32-01-jump-format]] the builder rules; [[spec-32-02-jump-race]] to race it; [[spec-32-04-jump-drawing]] the picture, `tileSvg("jump", world)`. Provides: None.

## Business rules
- The gap cell takes a drop, a tap or a drag like any cell: it acts on the piece there, not on the jump.
- Problems are shown on a ramp cell.
- The step-by-step mode follows the road over a jump and offers it wherever a straight fits with room for three cells.

## Decided by the agent
- The palette button is named "Jump".
- Dragging it places its first ramp where dropped, shifted inside the grid if needed.
- The palette gets a third column (grid cells about 24 px at 568 × 320), so Jump, and later Cross and Junction, fit; the tests expecting 9 choices expect 10.
- Turning pivots on the gap cell, shifting only to stay on the grid; a piece under a new ramp cell gives "No room to turn".
- Step by step offers a jump when both ramp cells are free; the gap may be empty or hold road.
- A waypoint tap on a jump says "A jump is always a waypoint"; Flip says "This piece looks the same flipped".
- The waypoint flag is drawn on the first ramp.
- The step-by-step search gives up after 500 steps a piece, down from 1500: with jumps, dead ends are cut later, and the slowest grid took over 100 ms on the CI machine. In play tests 0.4% of the pieces found needed more than 500, so those are no longer offered.

## Acceptance scenarios
- **Place.** Given the palette, when Jump is dropped on the grid, then three cells show ramp, gap, ramp.
- **Road under.** Given a placed jump, when a straight is dropped in the gap, then both stay.
- **Turn.** Given a jump, when tapped, then it turns between upright and level about its gap cell, so the piece in the gap stays.
- **Race it.** Given a lap with a jump built by hand, when Test is tapped, then it races.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[builder]] in `docs/current/` describes it
- [x] `make check` passes
