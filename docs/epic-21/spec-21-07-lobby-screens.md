---
type: spec
status: Specified
epic: "21"
updated: 2026-12-23
---
# Spec 21-07: the game's side of lobby waypoints

**Status:** Specified — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the lobby client

## Outcome
Everyone in a lobby races the host's waypoints.

## Out of scope
The lobby messages and their checks ([[spec-21-04-lobby-waypoints]]). Showing waypoints in the room. Counting live places ([[spec-21-02-race-waypoints]]).

## Contract
Needs: [[spec-21-04-lobby-waypoints]] (mocked until built) and [[spec-21-05-keep-and-share]] (saved `layers` and race setup).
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

## Acceptance scenarios
- **Lobby.** Given a host with such a track, when two emulated phones race it, then both skip the same tile.
- **Change.** Given a room on such a track, when the host changes only the laps, then the waypoints stay.
- **Own copy.** Given a guest with the same layout and every waypoint saved, when the race runs, then they skip the removed tile and their saved copy is unchanged.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/multiplayer.md` says the phones race the room's waypoints
- [ ] `make check` passes
