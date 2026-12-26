---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-11: junction racing

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the race rules, computer cars and run check over split roads
**Guarded:** no

## Outcome
At a split the player takes either way, and the lap counts whichever it was.

## Out of scope
Separate times or boards per way. Drawing ([[spec-32-12-junction-drawing]]).

## Contract
Needs: [[spec-32-10-junction-format]] `path`, `links`, `sides`, `waysOf`.
Provides:
- `RaceState` gains `sideNext` (the place counted to on the side way) and `way` (0 main, 1 side, of the last waypoint counted). To [[spec-32-12-junction-drawing]] through `nextTiles(race)`, which replaces `nextTile` and returns every piece awaited: both ways' next one before either is finished.
- `checkRun` accepts either way at each split, on each lap.

## Business rules
- The join counts once every waypoint of one way has been passed in order; the two ways are counted apart, so a car may turn back and take the other.
- A way with no waypoint left is passed by any route.
- Passing parts of both ways does not add up to one.
- A fall brings the car back on the way of the last waypoint counted.
- A ghost that takes the other way is drawn where it went; the player is not bound to it.
- Tracks without junctions drive and judge exactly as before.

## Decided by the agent
- Computer cars take ways in turn: car slot plus lap, even straight, odd side.
- Computer standings on a side way count its share of the way between split and join, so the two compare.
- One best time and board per track, whichever way was taken.

## Acceptance scenarios
- **Either way.** Given a split, when a lap is driven by each way, then both count.
- **Half and half.** Given part of one way and part of the other, then the join does not count.
- **Computer.** Given three computer cars, then both ways are used and every car finishes.
- **Respawn.** Given a fall on the side way, then the car comes back on the side way.
- **Run check.** Given ghosts by either way, then both are accepted; one cutting across is refused.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
