---
type: spec
status: Complete
epic: "29"
updated: 2026-12-24
---
# Spec 29-03: headlight beams

**Status:** Complete — 2026-12-24
**Epic:** [[epic-29]]
**Pass:** later: changes how the shipped cars look
**Deliverable:** frontend: a beam in front of each car
**Guarded:** no

## Outcome
A player sees a soft beam of light ahead of every car on the track.

## Out of scope
Ghosts, the Car screen picture, darkness, shadows, beams that stop at objects or walls, a setting.

## Contract
Needs: the lamps of [[spec-24-01-car-lights]].
Provides: none.

## Business rules
- The player's, the computer's and friends' cars have a beam, always on; no ghost has one.
- The beam turns, shrinks and disappears with its car.
- It is drawn over the road and anything lying on it, and under every car.
- It changes only the drawing.
- The race keeps the frame rate of today with 8 cars.

## Decided by the agent
- One faint pale yellow cone from each front lamp, about one tile long, widening and fading out; strength chosen so the road stays readable on the light table, to retune after the owner sees it.
- Also on in the builder's test drive, on the start line and for a spectator.
- Drawn in code, with no image file, built once with the scene.
- The frame rate is held by a real phone and the check that drawn objects do not grow, with no frame test in CI.
- All beams sit in one layer above the props and under every car and ghost.
- A dimmed friend's car has a dimmed beam; a spectator sees the racers' beams.
- The car shown behind the menu, pause and finish screens keeps its beam.
- A beam may carry on past the table's edge.
- Each cone is 18 overlapping faint bands, 1 tile long, 0.05 tiles wide at the lamp and 0.33 at its end.

## Acceptance scenarios
- **Own.** Given a race, then the player's car has a beam ahead of it that turns with it.
- **Others.** Given computer cars or a live race, then each of those cars has one.
- **Ghost.** Given a race against a ghost, then the ghost has none.
- **Fall.** Given a car that fell off the table and is gone, then so is its beam.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/look.md` describes them
- [x] `make check` passes

## Status notes
The owner looked at the beams on a phone and found them good, and the frame rate with 8 cars fine (2026-12-24).
