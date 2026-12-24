---
type: spec
status: Specified
epic: "23"
updated: 2026-12-24
---
# Spec 23-03: the room's collision choice, server

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** later: changes the order of a shipped lobby start
**Deliverable:** backend: the lobby rules and server
**Guarded:** no (an additive change to the lobby's messages)

## Outcome
A lobby holds whether collision is on, and its Hits and Skid choices, set by its host and told to everyone in it, and each race's start order is drawn afresh.

## Out of scope
Working out hits, checking positions, any screen.

## Contract
Needs: the values of `hits` and `skid` of [[spec-23-07-hit-settings]], built: the keys of `HIT_STRENGTHS` and `SKID_STEPS` in `src/game/collision.js`.

Provides to [[spec-23-04-live-collision]], additive to the socket contract in [[multiplayer]], `PROTOCOL` unchanged:
- Client to server: `{ "type": "collision", "on": <boolean> }`, `{ "type": "hits", "hits": "light" | "normal" | "strong" }` and `{ "type": "skid", "skid": "none" | "short" | "long" }`.
- Server to client: every `state` carries `collision: <boolean>`, `hits: <string>` and `skid: <string>`, with those values.
- The `members` of `start` are in grid order, the first at the front. Same field, now shuffled.
- No new error: a message that may not apply is dropped, as `track` is.

## Business rules
- A new lobby has collision off, Hits `normal` and Skid `none`.
- Only the host, only in the room, only with a listed value that differs, changes one of the three. It then clears everyone's ready, counts as activity and tells everyone the new `state`.
- Hits and Skid can be changed with collision off; they do something only when it is on.
- They stay through races, track changes and a change of host, for the life of the lobby.
- At every start the server shuffles the racers into the `members` of `start`, the same list to everyone. The room's member list and the results are unchanged.
- Nothing is stored or logged.

## Decided by the agent
- One choice for the whole room, by the host, not one per player.
- A change clears ready, as a new map does.
- One message for each of the three, named as its field. A new lobby takes the solo defaults, not the host's own settings.
- The shuffle is a Fisher-Yates on a copy of the racers, using the `random` passed to `handle`; the member list and the results keep their order. The test that expects join order in `start.members` changes with it.
- A new host keeps the three choices; accepting a suggested map leaves them.
- `docs/current/` says to run `make server` before `make publish`: a new game on an old server would show a switch that does nothing.
- It ships in one pull request with [[spec-23-04-live-collision]].
- `on` must be a real boolean; `hits` and `skid` a string that is an own key of `HIT_STRENGTHS` or `SKID_STEPS` (`Object.hasOwn`), imported from `src/game/collision.js`, not copied.
- Only the ids sent in `start.members` are shuffled; `lobby.racers` is left as it is.
- For [[spec-23-04-live-collision]], to settle in its review: the race applies the room's `hits` and `skid`, not the phone's own; a missing or unknown value reads as `normal` or `none`; a scenario has the host's choices reach both phones.
- An old game in the room ignores the field and is driven through by its own screen, while others bump it; no version gate.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | In lobby races, who sets Hits and Skid? | The host |
| 2 | Is solo collision tried, so multiplayer can start? | Yes, played with it |
| 3 | How do Hits and Skid appear in the room? | Both shown to everyone, under Collision, even when it is off; only the host changes them. Built in [[spec-23-04-live-collision]] |

## Acceptance scenarios
- **Default.** Given a new lobby, then `state.collision` is false, `state.hits` is `normal` and `state.skid` is `none`.
- **Host sets.** Given ready members, when the host sends on, Strong or Long, then all get the new value in `state` and nobody is ready.
- **Refused.** Given a guest, a race under way, or a value not listed, then nothing changes and nothing is sent.
- **Stays.** Given collision on, Strong and Long, when a race ends or the host leaves, then they are unchanged.
- **Shuffled.** Given fixed random values, when the host starts, then `start.members` is in the drawn order, holds every racer once and no spectator.
- **Over the socket.** Given two real sockets, when the host sends it, then both receive the new state.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[multiplayer]] in `docs/current/` describes the messages and fields
- [ ] `make check` passes
