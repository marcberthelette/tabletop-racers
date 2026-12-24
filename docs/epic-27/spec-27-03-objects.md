---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-03: cups and cereal

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** rules: solid cups and pushable cereal
**Guarded:** no

## Outcome
A juice cup stands in the road and stops a car; cereal pieces fly off when hit and slow the car a little.

## Out of scope
Drawing, and syncing cereal between phones.

## Contract
Needs: `item` `cereal`, `cupLeft`, `cupRight` from [[spec-27-01-surface-format]].
Provides: `createObjects(track, mode)` with `step(cars)` and `reset()`, run after each driving step for the player and the computer's cars together; `objects()` answers `[{ kind: "cup" | "cereal", x, y }]` in tiles for [[spec-27-04-drawing]] and [[spec-27-10-lobby-screens]].
- This spec also wires `createObjects`, `step` and `reset` into `src/main.js` (solo, computer, test drive, live).
- `step` takes `[{ state, push }]`, once each driving step, and applies the pushes itself.
- `objects()` works on any track with items, raceable or not, in a stable order; the cup radius is exported.

## Business rules
- A cup never moves and there is always room to pass it.
- Objects are solid only while racing, like cars ([[spec-23-01-contact-rules]]), whatever the Collision choice.
- A restart and a new race put every piece back.
- In a live race each phone moves its own cereal from its own car only; ghosts touch nothing.

## Decided by the agent
- A cup is a circle of radius 0.12 tiles, half way along its piece, a quarter of the road's width left or right of the middle. A car bounces off it with the car bounce of 0.5.
- A cereal piece of the track holds 5 small loops spread over its road. A car that hits one loses 8% of its speed once, and the loop slides on and stops within a tile, where it stays. It may leave the road or the table.
- Cereal does not push cereal.
- Computer cars steer to the free side of a cup.
- A cup is not solid for a car until that car has been clear of it, so a car back from a fall is not stuck.
- Each loop moves and slows a car once until `reset()`.
- Objects are apart from car collision, so best times and ghosts stay on; only nearby ones are checked; loop positions come from the track alone.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 3 | In a live race, does everyone see cereal move the same way? | No: each phone moves its own |

## Acceptance scenarios
- **Cup.** Given a car driving straight at a cup, then it does not pass through and the cup has not moved.
- **Way past.** Given a cup on a narrow and on a wide piece, when a car takes the other side, then it touches nothing.
- **Cereal.** Given a car through a cereal piece, then at least one loop has moved, the car is slower, and after Restart every loop is back.
- **Computer.** Given each built-in loop with cups, when a Hard car races, then it finishes.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
