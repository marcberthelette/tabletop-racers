---
type: spec
status: Complete
epic: "31"
updated: 2026-12-26
---
# Spec 31-03: tournament in the lobby, server side

**Status:** Complete — 2026-12-26
**Epic:** [[epic-31]]
**Pass:** first
**Deliverable:** backend: the lobby rules (`src/game/lobby.js`) and the server (`server/live.js`)
**Guarded:** no

## Outcome
The host of a lobby can set a tournament; the server keeps its tracks and points, sets each race's track and grid, and tells everyone the standings.

## Out of scope
Screens ([[spec-31-04-lobby-tournament-screens]]), rejoining, computer cars, anything kept beyond the lobby's memory.

## Contract
Needs: [[spec-31-01-tournament-rules]] gives `newStandings`, `addRace`, `gridFor`, `RACE_COUNTS`, `GRID_ORDERS`.

Provides, to [[spec-31-04-lobby-tournament-screens]]. **Additive** to the socket of [[multiplayer]]: `PROTOCOL` stays 2. Each frame a phone sends stays within 1024 bytes; the server's frames have no cap.
- `hello` gains optional `tournaments: 1`: the game reads tournaments. Anything but a number of 1 or more is none.
- Client to server, host only, in the room:
  - `leg {i, track, layers, surfaces}`: holds the track of race `i + 1` (`i` 0 to 7); `layers` and `surfaces` are optional and read as `""`, as in `track`. No reply; a track that does not read, or that a member cannot read, is `refused` `bad_track` and empties that slot.
  - `tournament {races, laps, order}`: `races` 4 or 8 sets a tournament from legs 0 to `races - 1`; `laps` 1 to 5; `order` `"reverse"` or `"standings"`. `races: 0` ends one.
- Server to client, in every `state`: `tournament`, `null` or
  `{ races, race, order, done, standings: [{ id, name, points, last, gone }] }`. `race` is the number (from 1) of the race to come or running, and `races` when `done`. `standings` is best first, empty until the first race starts; `last` is the place in the latest race or `null`; `gone` is true for a racer who left.
- New `refused` reason: `old_game`, to the host, when a member's `hello` had no `tournaments`.
- `start`, `results` and the other messages are unchanged. `handle` takes an optional last argument, the sender's `tournaments`.

## Business rules
- **Setting:** a valid `tournament` needs every leg, every leg readable by every member, and every member on a game that reads tournaments; else nothing changes; a leg a member cannot read is `refused` `bad_track`. Every `tournament` message, taken or refused, uses up the held legs, and a set tournament keeps its own copy. One with `races` 4 or 8 between races replaces the running tournament and resets the standings. It sets the room's track, layers, surfaces and laps to race 1's and clears ready.
- **While set and not done:** `track`, `suggest`, `back`, `accept` and `decline` are ignored, and pending suggestions are dropped.
- **Started** with the first race's countdown: its racers are the drivers. From then a `join` to race is `refused` `started`, a join to watch is allowed in the room (in a countdown or race it is refused as today), and `spectate` is ignored. A countdown dropped before race 1 runs puts it back to not started, with `standings` empty again.
- A game without `tournaments` joining a lobby with a tournament set, done or not, is closed 4000 `update`. A join, to watch too, is checked against what every leg's track needs, not only the current one.
- **Start** works as today (two racers, all ready). The grid of `start.members` is `gridFor` over the tournament's racers still there.
- **End of a race:** `results` as today, then the standings are updated, then the room's track becomes the next race's, then `state`. A racer who did not finish gets 0 points; one who finished and then left keeps the place, as in `results`. Those who left stay in the standings.
- **Done** after the last race, or when fewer than two of its racers remain once race 1 has run: the room acts as an ordinary room (join, suggest, spectate) with the final standings in `state`; the next `track`, `start` or `tournament` clears them.
- `tournament {races: 0}` drops it at once and leaves the room's track.
- A new host takes over the tournament as it is. The lobby's timers are unchanged.
- Only the host's `leg` and `tournament` are taken; a repeat of `start` or a message in the wrong phase changes nothing.
- Nothing about a tournament is written to the database or a log.

## Decided by the agent
- The tracks go one per message because a frame holds 1024 bytes, and live on the server so a new host can carry on.
- No late joiners: they could not win.
- A dropped player keeps their points and cannot come back: rejoining needs a way to prove who they are.
- The 2 hour life of a lobby is enough for 8 races.
- The held legs are dropped when the host changes, so a new host never sets the old one's tracks.

## Acceptance scenarios
- **Set.** Given 4 legs and `tournament {races: 4}`, then everyone's `state` shows race 1 of 4 on leg 0's track.
- **Missing leg.** Given 3 legs and `races: 4`, then nothing changes.
- **Old leg.** Given a tournament was set and 3 new legs are sent, when `races: 4` follows, then nothing changes.
- **Last one.** Given 2 racers after race 1, when one leaves, then the tournament is `done`.
- **Old game.** Given a member without `tournaments`, then the host gets `old_game`; given a tournament set, when such a game joins, then it closes 4000 `update`.
- **Run.** Given 2 racers, when 4 races finish, then each `state` carries the right points and next track, and the last has `done: true`.
- **Grid.** Given `reverse` and a leader after race 1, then the leader is last in race 2's `start.members`.
- **Leave.** Given a racer who leaves in race 2, then they stay in the standings as `gone` and score 0 for the rest.
- **Host leaves.** Given the host leaves, then the new host can start the next race on the right track.
- **Locked.** Given a started tournament, then `track` is ignored, a join is `refused` `started` and a join to watch is taken.
- **Today.** Given no tournament, then every current lobby test passes and `state.tournament` is `null`.

## Definition of done
- [x] Each scenario passes as a test, written first (unit for the rules, server for the socket)
- [x] `docs/current/` ([[multiplayer]]) describes the messages
- [x] `make check` passes

## Status notes
- Not tried on real phones against the live server; the owner accepted this at the close of [[epic-31]] (2026-12-26).
