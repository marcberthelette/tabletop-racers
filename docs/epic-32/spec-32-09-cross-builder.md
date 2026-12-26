---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-09: cross in the builder

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the builder's screen for the cross, with step-by-step mode (`src/game/guide.js`)
**Guarded:** no

## Outcome
A player places a cross and builds a track that crosses itself.

## Out of scope
Turning it: all turns look the same.

## Contract
Needs: [[spec-32-06-cross-format]], [[spec-32-07-cross-race]] to race it, [[spec-32-08-cross-drawing]] (`tileSvg("cross", world)`). Provides: None.

## Business rules
- A tap leaves a cross as it is.
- The step-by-step mode offers a cross where a straight fits and goes straight through one already placed.

## Decided by the agent
- The palette button is named "Cross".
- A tap returns the track unchanged: no undo step, no unsaved change.
- Step by step never says "Loop closed", or offers a piece, unless the loop can still pass every placed cross both ways; unit tests first, one for closing with an arm unused.
- The button takes the next place in the third palette column; the choice-count tests go from 10 to 11. The step choice reads "Cross ahead"; narrow road only.
- Flip says "This piece looks the same flipped"; a waypoint tap says "A cross is always a waypoint".
- A cross drags, moves and is removed like any one-cell piece.

## Acceptance scenarios
- **Build an eight.** Given an empty grid, when an eight with a cross is built by hand, then Test races it.
- **Step through.** Given the step mode arriving at a placed cross, then the road continues straight past it.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[builder]] in `docs/current/` describes it
- [ ] `make check` passes
