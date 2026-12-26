---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-02: jump racing

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the race rules: flight, progress, computer cars and the run check
**Guarded:** no

## Outcome
A car flies over the gap when it is fast enough, and the jump counts only then.

## Out of scope
Drawing the flight ([[spec-32-04-jump-drawing]]), the lobby's message ([[spec-32-03-jump-server]]).

## Contract
Needs: [[spec-32-01-jump-format]] gives the `jump` tile, `jumpParts`, `ports`, `links`.
Provides:
- `DriveState.air`: 0 on the ground, else the share of the flight done, above 0 and up to 1. `state.scale` stays 1 in the air: ghost samples are unchanged. To [[spec-32-04-jump-drawing]].
- `positionOf` adds `a: 1` while the car is in the air, absent otherwise; `liverace` reads it: that car is not solid and carries `air: true`. To [[spec-32-03-jump-server]] and [[spec-32-04-jump-drawing]].
- `checkRun` accepts the runs of jump tracks. To [[spec-32-03-jump-server]].

## Business rules
- A flight starts when a car crosses from a ramp cell into its gap with a speed towards the far ramp of at least 0.6 × its top speed (1.8 tiles a second for today's car). Either end can be taken.
- In the air the car keeps its velocity and heading; steering, gas, brake, surfaces, spills, boosts, cups, cereal and hits do nothing. It lands once it has travelled 1 tile towards the far ramp, wherever it then is.
- A slower car drives into the gap: nothing falls. The gap is off road, or the other road when one is there.
- The jump counts only when a flight lands on its far ramp in race direction. Driving through the gap, landing beside the ramp or flying it backwards does not count, and the player drives back to take it.
- A fall after the jump counted brings the car back on the far ramp, facing on; before it counted, on the waypoint before.
- `checkRun` cannot see a flight, so on the far ramp it holds both states, counted and not, and accepts a run that either explains. It is never stricter than the game.
- Countdown, finish and falls behave as today; a track without a jump drives exactly as before, so `RULES_VERSION` does not change.

## Decided by the agent
- Take-off speed 60% of the car's top speed: below it is out of reach from the gap (off road 40%), and reachable from rest well within one tile.
- Computer cars always clear a jump: at the take-off they are given at least the take-off speed. They do not slow for it.
- No steering in the air.
- Random boosts never appear on a jump.

## Acceptance scenarios
- **Fast.** Given a car at top speed up a ramp, then it flies, lands on the far ramp and the jump counts.
- **Slow.** Given a car at 50% up a ramp, then it drives into the gap, the jump does not count and "Missed a tile" shows at the line.
- **Go back.** Given a missed jump, when the car returns behind the ramp and takes it fast, then it counts.
- **Over a road.** Given a car crossing on the road in the gap while another flies over, then they do not touch.
- **Computer.** Given three computer cars at every level, then each finishes a jump track.
- **Run check.** Given a ghost of a finished jump race, including one with a missed jump retaken, then `checkRun` accepts it; a ghost that never reaches the far ramp is refused.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
