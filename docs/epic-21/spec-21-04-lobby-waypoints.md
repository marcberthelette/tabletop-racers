---
type: spec
status: Complete
epic: "21"
updated: 2026-12-24
---
# Spec 21-04: waypoints in a lobby

**Status:** Complete — 2026-12-24
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the lobby messages (`src/game/lobby.js`, served by `server/live.js`) (`guarded`: the API contract)

## Outcome
A lobby carries the chosen map's waypoints with its code, so every racer gets the same ones.

## Out of scope
The game's side of the messages ([[spec-21-07-lobby-screens]]). Changing how live places are counted ([[spec-21-02-race-waypoints]]).

## Contract
Needs: [[spec-21-01-layer-format]].
Provides to [[spec-21-07-lobby-screens]]: every lobby message that carries `track`, in either direction, also carries `layers`, a string. From the phone it is optional (absent is `""`); from the server it is always there. The carriers are `create`, `track` and `suggest` from the phone, and `state`, `suggestion` and each item of `suggestions` from the server.

## Business rules
- A `layers` that is not a string, does not read for the track, or is not empty on a built-in track is `bad_track`: `create` answers it, a `track` or `suggest` is dropped, as today.
- Changing the map replaces the waypoints with it.
- Two suggestions of the same track and laps stay one, with the waypoints of the first.
- `PROTOCOL` stays 1.

## Decided by the agent
- The host's phone says the waypoints: an unpublished track is known nowhere else.
- An older game in the room ignores the field and must pass every tile, so it is slower, never wrong. A reload fixes it.
- A suggestion keeps its `layers`, so accepting it applies them.
- The all-null `suggestion` carries `layers: ""`.
- The test that the largest `create` stays under 256 bytes uses `MAX_LAYERS`.

## Acceptance scenarios
- **Carry.** Given a host who creates a lobby with a corner removed, when a guest joins, then the guest's state has the same `layers`.
- **Change.** Given that lobby, when the map changes to a track without `layers`, then the state answers `""`.
- **Bad.** Given `layers` that do not fit the track, then `bad_track`.
- **Suggest.** Given a guest's suggestion with `layers`, then the host's copy has them.

## Definition of done
- ~~Each scenario passes as a test, written first~~ → accepted: the owner accepted on 2026-12-24 that its tests were not seen failing before the code; every scenario passes
- [x] `docs/current/multiplayer.md` describes the field
- [x] `make check` passes
