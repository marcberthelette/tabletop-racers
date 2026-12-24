---
type: spec
status: Complete
epic: "23"
updated: 2026-12-24
---
# Spec 23-04: collision in a live race

**Status:** Complete — 2026-12-24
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
- **The room** has a "Collision: Off" or "On" button next to Change track (Suggest), for everyone. It opens the Collision (Off, On), Hits (Light, Normal, Strong) and Skid (None, Short, Long) choices, Hits and Skid even with collision off. Only the host can change them. Only the tap sends. The room's left side is kept for the track, the suggestions and a later tournament layout.
- **The race** reads all three choices from the `state` at its start. Off: cars pass through each other, as today.
- **On:** each step, the contacts are worked out between the player's car and the others where this phone draws them, their velocity taken from the two received points around where each is drawn. Only the player's own push is applied.
- **Who is solid:** the player's car while racing and not falling; another car while racing, not falling, heard from in the last 2 seconds and with its race time `n` still moving: once `n` has stopped for 2 seconds, as with a locked phone or a game in the background, it is driven through. A finished, left or dimmed car is driven through. Spectators have no car.
- The pause menu does not make a car less solid: the race is live.
- The solo settings `collision`, `hits` and `skid` play no part, and no time is kept, as for every lobby race.
- Speed: at most 8 cars a step, nothing added to the drawing.

## Decided by the agent
- A hit is against where the other car is seen, about 150 ms plus the network behind, with no guessing ahead; so a car chasing another feels a hit that the leader may not.
- No mark on screen beyond the room's button and menu.
- A car's velocity comes from the two received points around where it is drawn (the last two when it is drawn at the last one), timed by the sender's `n`, not arrival time, capped at boosted top speed, and zero if their `n` is the same.
- No server checks of positions: a modified game can shove others. The cap limits only the speed exchanged, not how far the cars are moved apart. This settles what A-100 deferred until collision.
- Positions carry no falling flag: a car is falling while either point around it has `f` below 100, which also covers the jump back after a fall.
- If the two points around a car are more than 2 seconds apart, it is not solid.
- The 2 seconds of a stopped `n` are counted on the receiving phone, from when messages arrive.
- A spectator is not in `start.members` and gets no `place`.
- A phone back from the background starts a new `createContacts`, so a car now overlapping its own does not shove it.
- `createRemotes().cars()` says which cars have finished; dimming alone lags by 2 seconds.
- `hits` and `skid` are checked with `Object.hasOwn`, else `normal` and `none`.
- Each live race makes its own `createContacts`, a spectator's next race included. Only the player's push is applied.
- Lobby races are always lap races, so the 8-place grid always applies (what A-167 left to this review).
- A test starts from the grid, on a very short track too, so a car behind the start tile is not placed as if a lap down.
- A free lap from a back place on a track with almost no waypoints stays allowed (spec 23-05, answer 3).
- In the room guests see the three choices disabled, and all are disabled while a race is starting; all can be reached at 568 by 320.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | In lobby races, who sets Hits and Skid? | The host |
| 2 | How do Hits and Skid appear in the room? | Both shown to everyone, under Collision, even when it is off; only the host changes them |
| 4 | Where in the room are the three choices? (2026-12-24, on seeing them on the left side) | In a menu next to Change track; the left side is kept for the tournament map layout and suggestions |
| 3 | Is the car of a player whose phone is locked or in the background solid? | No: others drive through a car whose race clock has stopped |

## Acceptance scenarios
- **Seen by all.** Given two phones in a room, when the host turns it on, then both show "Collision: On".
- **Menu.** Given a room, then the three choices are in a menu next to Change track and none is on the left side.
- **Hits and Skid.** Given two phones in a room, when the host chooses Strong and Long, then both show them, the guest cannot change them, and the race uses them on both phones whatever their solo settings are.
- **Bump.** Given it on, when a player drives into another car, then their own car is pushed and does not pass through.
- **Off.** Given it off, then cars pass through each other.
- **Start.** Given 8 racers, then each phone shows them in 8 places in the order of `start.members`, none touching.
- **Finished car.** Given one player has finished, then another drives through that car.
- **Silent car.** Given a car not heard from for 2 seconds, then it is driven through.
- **Stopped clock.** Given a car still sending while its `n` has not moved for 2 seconds, then it is driven through; a player in the pause menu stays solid.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[multiplayer]] in `docs/current/` describes it
- [x] `make check` passes

## Status notes
Accepted by the owner (2026-12-24), not tried on real devices, to be adjusted through later features: how hits feel between real phones over a real network, and what happens to the car of a locked or backgrounded phone.

The browser tests were written before the screens but not seen failing. The test from the grid runs on Short loop only, not on a very short track. The eight racers' places are checked on one phone's own car, and that no two places touch by [[spec-23-05-grid-rules]].
