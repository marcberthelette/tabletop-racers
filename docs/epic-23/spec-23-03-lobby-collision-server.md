---
type: spec
status: Specified
epic: "23"
updated: 2026-12-23
---
# Spec 23-03: the room's collision choice, server

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** later: changes the order of a shipped lobby start
**Deliverable:** backend: the lobby rules and server
**Guarded:** no (an additive change to the lobby's messages)

## Outcome
A lobby holds whether collision is on, set by its host and told to everyone in it, and each race's start order is drawn afresh.

## Out of scope
Working out hits, checking positions, any screen.

## Contract
Needs: None.

Provides to [[spec-23-04-live-collision]], additive to the socket contract in [[multiplayer]], `PROTOCOL` unchanged:
- Client to server: `{ "type": "collision", "on": <boolean> }`.
- Server to client: every `state` carries `collision: <boolean>`.
- The `members` of `start` are in grid order, the first at the front. Same field, now shuffled.
- No new error: a message that may not apply is dropped, as `track` is.

## Business rules
- A new lobby has collision off.
- Only the host, only in the room, only with a boolean that differs, changes it. It then clears everyone's ready, counts as activity and tells everyone the new `state`.
- It stays through races, track changes and a change of host, for the life of the lobby.
- At every start the server shuffles the racers into the `members` of `start`, the same list to everyone. The room's member list and the results are unchanged.
- Nothing is stored or logged.

## Decided by the agent
- One choice for the whole room, by the host, not one per player.
- A change clears ready, as a new map does.
- An old game in the room ignores the field and is driven through by its own screen, while others bump it; no version gate.

## Acceptance scenarios
- **Default.** Given a new lobby, then `state.collision` is false.
- **Host sets.** Given ready members, when the host sends on, then all get `collision: true` and nobody is ready.
- **Refused.** Given a guest, a race under way, or `on` not a boolean, then nothing changes and nothing is sent.
- **Stays.** Given collision on, when a race ends or the host leaves, then it is still on.
- **Shuffled.** Given fixed random values, when the host starts, then `start.members` is in the drawn order, holds every racer once and no spectator.
- **Over the socket.** Given two real sockets, when the host sends it, then both receive the new state.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[multiplayer]] in `docs/current/` describes the message and field
- [ ] `make check` passes
