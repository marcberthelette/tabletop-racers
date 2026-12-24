---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-08: surfaced tracks in a lobby

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the lobby's socket
**Guarded:** no: additive (the epic's pull request is guarded anyway)

## Outcome
A lobby accepts a surfaced track from the host or a suggestion.

## Out of scope
Any screen, and syncing cereal.

## Contract
Additive to [[spec-14-02-lobby-server]]; needs [[spec-27-01-surface-format]].
- `create`, `track`, `suggest`, `state`, `suggestion` and each `suggestions` item carry an optional `surfaces` (an `S1` section) wherever `layers` travels; from the server it is always there, `""` for none. `layers` stays waypoints only. It is allowed with a built-in code (`W1` on a built-in stays `bad_track`).
- Two suggestions are the same only when track, surfaces and laps match.
- The `hello` may carry `surfaces: 1`, meaning the game reads surfaces. An older game ignores `layers` on a built-in code and would race it clean, so while such a game is in the room, a surfaced track is `refused` with `bad_track`; such a game joining a room that has one is closed with 4000 `update` (as for wide start tracks, [[spec-25-03-wide-start-server]]).
- `PROTOCOL` is unchanged.

## Business rules
- Surfaces or layers that do not read for the track, an `S1` in `layers` included: `create` answers `bad_track`; `track` and `suggest` are dropped, as today.
- A lobby race keeps no time, as today.

## Decided by the agent
- No new message and no new refusal reason.
- The old-game rule is that of [[spec-25-03-wide-start-server]]: `create`, `track`, `suggest`, `accept`, pending suggestions and spectators; checked before "full" and "started". `hello.surfaces` counts only as a number of 1 or more.
- `roomTrack` (`src/game/lobby.js`) applies surfaces, on a built-in code too. Suggestions merge on track, surfaces and laps, and keep the first one's waypoints.
- The longest `create` still fits in a message; `docs/current/multiplayer.md` describes it.
- A game without `surfaces: 1` is kept out of every surfaced track, built-in code or not: one rule.
- `surfaces` is `""` or one `S1` section; anything else is unreadable. A `track` or `suggest` without it clears them.
- `roomTrack(code, layers = "", surfaces = "")`; `handle` keeps the `hello` value on the member.
- The old-joiner check covers the room's and every pending suggestion's surfaces, and its close is not a failed join.
- The docs note that a server not yet updated drops surfaces, so `make server` runs before `make publish`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Does multiplayer send surfaces in their own field too? | Yes |

## Acceptance scenarios
- **Older game.** Given a member without `surfaces: 1`, when the host picks a surfaced track, then `bad_track`.
- **Accepted.** Given `create` with a built-in code and honey, then `state` carries it back.
- **Apart.** Given a plain and a honey suggestion of one layout and laps, then there are two items.
- **Waypoints.** Given `W1` on a built-in code, then `bad_track`.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
