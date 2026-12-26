---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-07: cross racing

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the race rules, computer cars and run check through a cross
**Guarded:** no

## Outcome
A race runs through a cross twice a lap, counting each pass in its turn.

## Out of scope
Drawing ([[spec-32-08-cross-drawing]]).

## Contract
Needs: [[spec-32-06-cross-format]] the doubled `path` and `links`. Provides: `createRace`, computer cars, `createRemotes` (`src/game/liverace.js`, lobby standings), `gridPose`, `respawnPose` and `checkRun` work on cross tracks, same signatures.

## Business rules
- The second pass counts only after the car has left the cross, even with every piece between the passes removed as a waypoint (game and `checkRun`).
- Each pass is its own place in race order; being on the cross counts only the pass that is next.
- Turning off at a cross gains nothing: the next tile in order is still needed.
- A fall brings the car back on the last pass counted, facing its direction.
- Cars on the two roads bump as anywhere else.
- Tracks without a cross drive and judge exactly as before.

## Decided by the agent
- Computer cars do not look for crossing traffic.
- A grid place on a cross just behind the line uses the later pass (`freeLap`).
- No random boost on a cross.

## Acceptance scenarios
- **Both passes.** Given an eight, when driven in order, then the lap counts.
- **Turn off.** Given a car that turns at the cross and skips a loop, then the lap does not count.
- **Computer.** Given three computer cars at every level, then each finishes an eight.
- **Respawn.** Given a fall after the second pass, then the car faces the second road's direction.
- **Run check.** Given a full ghost on an eight, then accepted; a ghost that turns at the cross and skips a loop is refused; one with a fall and respawn after the second pass is accepted.
- **Standings.** Given a friend's positions on an eight, then their laps and place are right on both passes.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
