---
type: spec
status: Specified
epic: "21"
updated: 2026-12-23
---
# Spec 21-04: waypoints in a lobby

**Status:** Specified — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the lobby messages (`src/game/lobby.js`, served by `server/live.js`) (`guarded`: the API contract)

## Outcome
A lobby carries the chosen map's waypoints with its code, so every racer gets the same ones.

## Out of scope
The game's side of the messages ([[spec-21-05-keep-and-share]]). Changing how live places are counted ([[spec-21-02-race-waypoints]]).

## Contract
Needs: [[spec-21-01-layer-format]].
Provides to [[spec-21-05-keep-and-share]]: every lobby message that carries `track`, in either direction, also carries `layers`, a string. From the phone it is optional (absent is `""`); from the server it is always there.

## Business rules
- A `layers` that does not read for the track is refused as `bad_track`.
- Changing the map replaces the waypoints with it.
- Two suggestions of the same track and laps stay one, with the waypoints of the first.
- `PROTOCOL` stays 1.

## Decided by the agent
- The host's phone says the waypoints: an unpublished track is known nowhere else.
- An older game in the room ignores the field and must pass every tile, so it is slower, never wrong. A reload fixes it.

## Acceptance scenarios
- **Carry.** Given a host who creates a lobby with a corner removed, when a guest joins, then the guest's state has the same `layers`.
- **Change.** Given that lobby, when the map changes to a track without `layers`, then the state answers `""`.
- **Bad.** Given `layers` that do not fit the track, then `bad_track`.
- **Suggest.** Given a guest's suggestion with `layers`, then the host's copy has them.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
