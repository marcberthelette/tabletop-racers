---
type: spec
status: Built
epic: "30"
updated: 2026-12-25
---
# Spec 30-03: random boosts

**Status:** Built — 2026-12-25, `make check` is still owed by CI
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** rules: boosts that come and go
**Guarded:** no

## Outcome
On a track with random boosts, a small boost appears on the road now and then, blinks and disappears. A car that touches it is boosted.

## Out of scope
Drawing and wiring into the race ([[spec-30-04-drawing]]), the builder's switch ([[spec-30-05-builder]]), boosting pads (unchanged, [[spec-28-01-speed-boost-rules]]).

## Contract
Needs: `boosts` from [[spec-30-01-format]].
Provides, pure: `createPickups(track, mode, id, size)` with `step(cars, n)` once each driving step (`n` is the race's step count; cars as for `createObjects`), `current(n)` answering `{ x, y, heading, blinking }` or `null`, and `reset()`.

## Business rules
- The place and time of every boost come from the track's id and the race step alone: every race on a track, and every phone in a live race, has the same ones.
- Taking a boost never changes when or where the next one appears.
- One car takes it: it is then gone for the computer's cars and the player alike. In a live race each phone keeps its own.
- Its effect is that of a boost pad. Ghosts take nothing; nothing appears during the countdown.

## Decided by the agent
- One at most: the first at 5 s, then every 10 s; it stays 6 s and blinks for the last 1.5 s.
- Radius 0.12 tiles, the small juice cup's size.
- On a piece that is not the start/finish, start or finish, between 0.2 and 0.8 of its length, within 0.3 of the road's width either side of the middle.
- Computer cars take it if they drive over it; they do not steer for it.
- The drive gains an additive method for the pad's rule: at least 90 steps, never shortened, a jump only when moving forward without the brake.
- `n` is `race.state.time`, the steps since Go: boosts at step 300 and every 600 after, for 360 steps, blinking from step 270 of each.
- Each boost is seeded from a hash of the id and its number, so `current(n)` does not depend on earlier calls.
- The piece is picked from the race order with `roadPoint`; with no eligible piece `current` is always null.
- A boost may land on a cup, spill or pad; its place is left as drawn.
- Two cars on the same step: the first in the list, the player, takes it. The caller passes only racing cars.
- No rules version bump: only new `boosts` tracks are affected.
- The pad's rule is `boost()` on the drive, exposed by `createRace` and `createOpponents`; `src/main.js` passes it with each car.
- `current(n)` also answers `heading`, the way of the race there.

## Answered by the owner
- A boost is about the size of the small juice cup, appears at random on the track, blinks, then disappears.
- Each track repeats the same places and times; a switch per track, off by default.
- Gone for the others against the computer; in multiplayer each phone keeps its own.

## Acceptance scenarios
- **Same every race.** Given one track, when two races run different lines, then each boost appears at the same step and place.
- **Take it.** Given a boost on the road, when a car touches it, then the car is boosted and it disappears.
- **Expires.** Given nobody touches it, then `blinking` is true from 4.5 s and it is gone at 6 s.
- **Switch off.** Given a track without `boosts`, then `current` is always null.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [ ] `make check` passes
