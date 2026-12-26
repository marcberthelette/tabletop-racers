---
type: spec
status: Complete
epic: "32"
updated: 2026-12-26
---
# Spec 32-02: jump racing

**Status:** Complete — 2026-12-26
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
- A flight starts when a car crosses from a ramp cell into its gap with a speed towards the far ramp of at least 0.5 × its top speed (1.5 tiles a second for today's car). Either end can be taken.
- In the air the car keeps its velocity and heading; steering, gas, brake, surfaces, spills, boosts, cups, cereal and hits do nothing. It lands once it has travelled 1 tile towards the far ramp, wherever it then is.
- A slower car drives into the gap: nothing falls. The gap is off road, or the other road when one is there.
- The jump counts only when a flight lands on its far ramp in race direction. Driving through the gap, landing beside the ramp or flying it backwards does not count, and the player drives back to take it.
- A fall after the jump counted brings the car back on the far ramp, facing on; before it counted, on the waypoint before.
- `checkRun` cannot see a flight, so on the far ramp it holds both states, counted and not, and accepts a run that either explains. It is never stricter than the game.
- A car in the air counts no waypoint and no line, those of a road in the gap included.
- A car in the air is not solid, for computer cars (`bump`) and for your own car in a lobby (`bumpLive`) too, and takes no cup, cereal or random boost.
- Off the table is judged only on landing; a respawn sets `air` to 0.
- `checkRun` tests the ramp cells, not the piece's box, and over a gap holds both "counted" and "not counted" for the road and line underneath.
- Countdown, finish and falls behave as today; a track without a jump drives exactly as before, so `RULES_VERSION` does not change.

## Decided by the agent
- Take-off speed 50% of the car's top speed: out of reach from the gap (off road 40%), reachable from rest within one tile, and under the 55% honey allows, so honey on a ramp cannot make a track unfinishable.
- Computer cars always clear a jump: at the take-off they are given at least the take-off speed. They do not slow for it.
- No steering in the air.
- Random boosts never appear on a jump.
- Lobby placing ignores positions marked `a: 1`.
- A friend's `air` comes from the earlier of the two positions it is drawn between, as braking does.
- At take-off a computer car's velocity is pointed straight along the jump.
- A knock that moves a car from a ramp into the gap takes off as driving does.
- A boost's time stands still during a flight.

## Acceptance scenarios
- **Fast.** Given a car at top speed up a ramp, then it flies, lands on the far ramp and the jump counts.
- **Slow.** Given a car at 45% up a ramp, then it drives into the gap, the jump does not count and "Missed a tile" shows at the line.
- **Go back.** Given a missed jump, when the car returns behind the ramp and takes it fast, then it counts.
- **Over a road.** Given a car crossing on the road in the gap while another flies over, then they do not touch.
- **Computer.** Given three computer cars at every level, then each finishes a jump track.
- **Run check.** Given a ghost of a finished jump race, including one with a missed jump retaken, then `checkRun` accepts it; a ghost that never reaches the far ramp is refused.
- **Honey.** Given honey on a ramp, when a car takes it with the gas held, then it flies.
- **Line below.** Given the start/finish in a gap, when a car flies over it, then no line or waypoint counts.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `make check` passes
