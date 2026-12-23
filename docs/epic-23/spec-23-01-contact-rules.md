---
type: spec
status: Specified
epic: "23"
updated: 2026-12-23
---
# Spec 23-01: contact rules

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** first: builds something not shipped yet
**Deliverable:** game rules: two cars touching, and a race taking a push
**Guarded:** no

## Outcome
The rules can say which cars touch in a step and how each is pushed, and a race can take that push. Nothing on screen changes.

## Out of scope
Any screen or setting; calling the rules from a race on screen ([[spec-23-02-solo-collision]], [[spec-23-04-live-collision]]).

## Contract
Needs: None.

Provides, in `src/game/collision.js`: `createContacts()` returns `{ step(bodies) }`.
- A body is `{ key, x, y, heading, vx, vy, length, width, solid }`: position in tiles, heading in radians, velocity in tiles per second, size as in `src/game/cars.js`; `key` names the car across steps.
- `step` is called once per race step with every car and returns a `Map` from key to `{ dx, dy, dvx, dvy }`, only for cars that are pushed. It changes none of the bodies. A caller applies the pushes of the cars it owns and ignores the rest.

Also provides, in the same file: `touching(a, b)`, whether two bodies overlap by the shape rule below, whatever their `solid`. Pure.

Provides, on `createRace` in `src/game/race.js`: `push({ dx, dy, dvx, dvy })`. Additive: a race never pushed behaves as today.

Provides, on `createOpponents` in `src/game/opponents.js`: `push(slot, push)`, the same on that computer car's race. Additive.

## Business rules
- **Shape.** A car is two circles of radius half its width, centred on its long axis so that together they are as long and wide as the car. Two cars touch when any circle of one overlaps any circle of the other.
- **Pairs start apart.** Two cars bump only after a step in which both were solid and not touching. A car that is not solid loses this with every other car, so a car put back onto another after a fall never flies apart.
- **A hit.** Equal weights. Each car moves half the overlap away. If they are closing, they exchange velocity along the line between the touching circles, with a bounce of 0.5. A hit never turns a car's heading.
- **Taking a push.** The car's position and velocity change by the push. Its speed changes by the part of `dvx, dvy` along its heading, never to more than its top speed (boosted when boosted) unless it was already faster, and never below its reverse top speed.
- **A push counts.** A waypoint or the line reached by a push counts exactly as if driven, the last lap included. A car pushed off the table falls.
- **Ignored pushes.** A push does nothing in the countdown, after the finish or during a fall.
- Pure and repeatable: no clock or chance; the same bodies in the same order give the same pushes.

## Decided by the agent
- Bounce 0.5, two circles per car, equal weights, no spin: first guesses to feel in play.
- A push never lifts a car over its top speed, taken on the surface it is on, times the boost when boosted.
- A pair that has been apart stays able to bump until one of the two is not solid or is missing from a step.
- When several circles of a pair overlap, the deepest is used, ties in a fixed order; circles with the same centre are pushed along a fixed direction.
- A car touching several others in one step gets the sum of the pushes, all worked out from the unchanged bodies.
- Bounce 0.5 is ordinary restitution: each car's velocity along the line changes by 0.75 of the closing speed.
- A push that finishes a race records the lap at the current time; the caller checks the phase again after pushing.
- A caller makes a new `createContacts` for each race and Restart, and applies each push once.

## Acceptance scenarios
- **Head on.** Given two solid cars, once apart, driving at each other, when they overlap, then both are pushed apart, equally and opposite.
- **From behind.** Given a faster car running into a slower one, then the slower speeds up, the faster slows, and neither passes its top speed.
- **Side by side.** Given two cars 0.19 tiles apart sideways and parallel, then nothing happens; at 0.17 they are pushed sideways.
- **Overlapping.** Given two cars overlapping since the first step, then no push until they have been apart once.
- **Not solid.** Given a car that is not solid, then nobody is pushed by it; when solid again over another car, no push until apart.
- **Over the line.** Given a car just behind the line with every waypoint passed, when a push takes it across, then the lap counts.
- **Off the table.** Given a car at the edge, when pushed past it, then it falls.
- **Countdown.** Given a race counting down, when pushed, then it does not move.

## Definition of done
- [ ] Each scenario passes as a unit test, written first
- [ ] `make check` passes
