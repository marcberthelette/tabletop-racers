---
type: spec
status: Built
epic: "32"
updated: 2026-12-26
---
# Spec 32-13: junction in the builder

**Status:** Built — 2026-12-26; the full check run is still to pass
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the builder's screen for the junction
**Guarded:** no

## Outcome
A player places, turns and flips junctions and builds a track with two ways.

## Out of scope
Step-by-step building of split roads.

## Contract
Needs: [[spec-32-10-junction-format]] (`canFlip`), [[spec-32-11-junction-race]] to race it, [[spec-32-12-junction-drawing]] (`tileSvg("junction", world, flip)`). Provides: None.

## Business rules
- Tap turns and Flip mirrors, as for other pieces.
- The check's problems show on the piece they name.
- The step-by-step mode is disabled, with a line saying why, on a track that holds a junction.

## Decided by the agent
- The palette button is named "Junction".
- A waypoint tap says "A junction is always a waypoint".
- The button takes the next place in the third palette column; the choice-count tests go from 11 to 12.
- The disabled "Step by step" shows "Step by step cannot build split roads"; `guide` answers "other" for a grid with a junction, so an Undo that brings one back ends the mode.
- Narrow road only; a junction drags, moves and is removed like any one-cell piece.

## Acceptance scenarios
- **Build two ways.** Given two junctions and two roads placed by hand, then Test races the track.
- **Flip.** Given a junction, when flipped, then its side road moves to the other side.
- **Step mode.** Given a track with a junction, then step by step is disabled and says why.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[builder]] in `docs/current/` describes it
- [ ] `make check` passes
