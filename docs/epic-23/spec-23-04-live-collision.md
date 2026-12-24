---
type: spec
status: Specified
epic: "23"
updated: 2026-12-24
---
# Spec 23-04: collision in a live race

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** later: changes where shipped live races start; collision is off until the host turns it on
**Deliverable:** frontend: the live grid, the room's choice and bumping in a live race
**Guarded:** no

## Outcome
A live race starts on a grid. The host turns Collision on in the room and chooses Hits and Skid, everyone sees them, and in the race each player's car bumps off the others.

## Out of scope
The server ([[spec-23-03-lobby-collision-server]]), both phones agreeing on every hit, changes to the positions sent.

## Contract
Needs: [[spec-23-01-contact-rules]] gives `createContacts` and `race.push`; [[spec-23-05-grid-rules]] gives `createRace`'s `place`; [[spec-23-03-lobby-collision-server]] gives the `collision` message and `state.collision` (missing reads as off) and `start.members` in grid order, the `hits` and `skid` messages and `state.hits` and `state.skid` (missing or unknown reads as `normal` and `none`); [[spec-23-07-hit-settings]] gives `HIT_STRENGTHS`, `SKID_STEPS` and `createContacts(strength, skid)`. Built against a fake server where the real one is not wanted.

Provides: None.

## Business rules
- **The grid,** collision on or off: each racer takes the place of its position in `start.members`. The solo setting `start` plays no part.
- **The room** shows "Collision: Off" or "On" under the laps to everyone, and under it the Hits (Light, Normal, Strong) and Skid (None, Short, Long) choices, even with collision off. Only the host can change them. Only the tap sends.
- **The race** reads all three choices from the `state` at its start. Off: cars pass through each other, as today.
- **On:** each step, the contacts are worked out between the player's car and the others where this phone draws them, their velocity taken from their last two positions. Only the player's own push is applied.
- **Who is solid:** the player's car while racing and not falling; another car while racing, not falling and heard from in the last 2 seconds. A finished, left or dimmed car is driven through. Spectators have no car.
- The pause menu does not make a car less solid: the race is live.
- The solo settings `collision`, `hits` and `skid` play no part, and no time is kept, as for every lobby race.
- Speed: at most 8 cars a step, nothing added to the drawing.

## Decided by the agent
- A hit is against where the other car is seen, about 150 ms plus the network behind, with no guessing ahead; so a car chasing another feels a hit that the leader may not.
- No mark on screen beyond the room's rows.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | In lobby races, who sets Hits and Skid? | The host |
| 2 | How do Hits and Skid appear in the room? | Both shown to everyone, under Collision, even when it is off; only the host changes them |

## Acceptance scenarios
- **Seen by all.** Given two phones in a room, when the host turns it on, then both show "Collision: On".
- **Hits and Skid.** Given two phones in a room, when the host chooses Strong and Long, then both show them, the guest cannot change them, and the race uses them on both phones whatever their solo settings are.
- **Bump.** Given it on, when a player drives into another car, then their own car is pushed and does not pass through.
- **Off.** Given it off, then cars pass through each other.
- **Start.** Given 8 racers, then each phone shows them in 8 places in the order of `start.members`, none touching.
- **Finished car.** Given one player has finished, then another drives through that car.
- **Silent car.** Given a car not heard from for 2 seconds, then it is driven through.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[multiplayer]] in `docs/current/` describes it
- [ ] `make check` passes
