---
type: spec
status: Specified
epic: "23"
updated: 2026-12-23
---
# Spec 23-04: collision in a live race

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** first: builds something not shipped yet, off until the host turns it on
**Deliverable:** frontend: the room's choice and bumping in a live race
**Guarded:** no

## Outcome
The host turns Collision on in the room, everyone sees it, and in the race each player's car bumps off the others.

## Out of scope
The server ([[spec-23-03-lobby-collision-server]]), both phones agreeing on every hit, changes to the positions sent.

## Contract
Needs: [[spec-23-01-contact-rules]] gives `createContacts` and `race.push`; [[spec-23-03-lobby-collision-server]] gives the `collision` message and `state.collision` (missing reads as off). Built against a fake server where the real one is not wanted.

Provides: None.

## Business rules
- **The room** shows "Collision: Off" or "On" under the laps to everyone; the host can change it there. Only the tap sends.
- **The race** reads the choice from the `state` at its start. Off: exactly today's race.
- **On:** each step, the contacts are worked out between the player's car and the others where this phone draws them, their velocity taken from their last two positions. Only the player's own push is applied.
- **Who is solid:** the player's car while racing and not falling; another car while racing, not falling and heard from in the last 2 seconds. A finished, left or dimmed car is driven through. Spectators have no car.
- The pause menu does not make a car less solid: the race is live.
- The solo setting `collision` plays no part, and no time is kept, as for every lobby race.
- Speed: at most 8 cars a step, nothing added to the drawing.

## Decided by the agent
- A hit is against where the other car is seen, about 150 ms plus the network behind, with no guessing ahead; so a car chasing another feels a hit that the leader may not.
- No mark on screen beyond the room's line.

## Acceptance scenarios
- **Seen by all.** Given two phones in a room, when the host turns it on, then both show "Collision: On".
- **Bump.** Given it on, when a player drives into another car, then their own car is pushed and does not pass through.
- **Off.** Given it off, then cars pass through each other.
- **Start.** Given all cars on the line at Go, then none is thrown.
- **Finished car.** Given one player has finished, then another drives through that car.
- **Silent car.** Given a car not heard from for 2 seconds, then it is driven through.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[multiplayer]] in `docs/current/` describes it
- [ ] `make check` passes
