---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-10: surfaced tracks in multiplayer

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the lobby and the live race
**Guarded:** no

## Outcome
Friends race a surfaced track together.

## Out of scope
Seeing each other's cereal.

## Contract
Needs: [[spec-27-08-lobby-server]], [[spec-27-03-objects]] and [[spec-27-04-drawing]].
Provides: the game's `hello` carries `surfaces: 1`.
- Needs also [[spec-27-01-surface-format]] and [[spec-27-05-keep-and-share]].
- A picked track is looked up by its id; its plain code goes as `track`, its waypoints as `layers` and its `S1` as `surfaces`, built-in layouts included.

## Business rules
- Everyone races the room's surfaces, whatever they have saved.
- Each phone moves its own cereal from its own car.

## Decided by the agent
- The room's picture shows the items; no extra text.
- Room and suggestion pictures and names use code and surfaces, and redraw when only surfaces change.
- In a live race only the player's own car moves cereal; a spectator's stays still.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 3 | In a live race, does everyone see cereal move the same way? | No: each phone moves its own |

## Acceptance scenarios
- **Room.** Given a host who picks a honey track, then the others' rooms draw the honey and their race has it.
- **Own cereal.** Given two phones, when one hits cereal, then only that phone's loops move.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
