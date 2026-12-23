---
type: spec
status: Built
epic: "21"
updated: 2026-12-23
---
# Spec 21-07: the game's side of lobby waypoints

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the lobby client

## Outcome
Everyone in a lobby races the host's waypoints.

## Out of scope
The lobby messages and their checks ([[spec-21-04-lobby-waypoints]]). Showing waypoints in the room. Counting live places ([[spec-21-02-race-waypoints]]).

## Contract
Needs: [[spec-21-01-layer-format]] (`writeLayers` of the saved track to send, `readLayers` to race), [[spec-21-02-race-waypoints]], [[spec-21-04-lobby-waypoints]] (mocked until built) and [[spec-21-05-keep-and-share]] (saved `layers` and race setup).
Provides: nothing.

## Business rules
- A lobby race uses the waypoints of the room, whatever the guest has saved.

## Decided by the agent
- The lobby client sends `layers` on create, map change, suggest and a change of laps only (then the room's current `layers`).
- A lobby race uses the room's waypoints and leaves a guest's saved copy as it is.
- Built-in tracks ignore `layers` from a lobby or a link.
- Unreadable `layers` at a lobby race start shows the same message as an unreadable code.
- The scenarios mock the lobby until 21-04 is built.
- A lobby race keeps no time, so it changes no saved waypoints or best times.
- The room's `layers` are applied where the live race builds its setup (`src/live-race.js`).
- "Set for the room" and "Suggest to host" compare `layers` as well as track and laps.
- A change of laps only is the laps control on the room's track; a track picked again sends the phone's saved `layers`.
- Unreadable `layers` in a room act like an unreadable code: Ready, Accept and "Me too" are off, with "Update the game to race this".

## Acceptance scenarios
- **Lobby.** Given a host with such a track, when two emulated phones race it, then both skip the same tile.
- **Change.** Given a room on such a track, when the host changes only the laps, then the waypoints stay.
- **Suggested.** Given a guest's suggestion with a removed corner, when the host accepts and races, then both skip it.
- **Unreadable.** Given a room with unreadable `layers`, then Ready is off and the reason shows.
- **Own copy.** Given a guest with the same layout and every waypoint saved, when the race runs, then they skip the removed tile and their saved copy is unchanged.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/multiplayer.md` says the phones race the room's waypoints
- [ ] `make check` passes
