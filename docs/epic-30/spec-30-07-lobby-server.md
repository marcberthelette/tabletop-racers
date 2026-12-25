---
type: spec
status: Built
epic: "30"
updated: 2026-12-25
---
# Spec 30-07: the lobby server

**Status:** Built — 2026-12-25; `make check` owed
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** backend: the lobby
**Guarded:** yes: architecture (old items refused)

## Outcome
Friends can race open tracks and tracks with spots; a game too old to read them is kept out.

## Out of scope
Sharing knocked cereal or taken boosts between phones.

## Contract
Needs: [[spec-30-01-format]].
Provides, to [[spec-30-08-phone]]:
- `create`, `track`, `suggest`, `state`, `suggestion`, `suggestions` carry the new sections in `surfaces`. `PROTOCOL` stays 2.
- `hello.surfaces: 3` means the game reads them. A track with `O1` or `P1` needs 3, as a boost needs 2 ([[spec-28-02-boost-lobby-server]]).
- A retired value is `bad_track`: **breaking**, as the owner answered.

## Business rules
- A member below the track's level is treated as for a surfaced track today (refused or closed with 4000 `update`).
- A message holding 40 spots is accepted.

## Decided by the agent
- Nothing is sent for random boosts: each phone makes the same ones from the track's id.
- The incoming frame limit grows from 512 to 1024 bytes (`MAX_FRAME` in `server/live.js`, `FRAME_BYTES` in `src/game/lobby.js`), with its doc and tests.
- The size test uses the longest `create`: longest code, all waypoints, a boost pad on every piece and 40 spots.
- A retired value in `track` or `suggest` gets no reply, as any unreadable track; only `create` answers `bad_track`.
- A track needs level 3 when open, with random boosts or any spot, else 2 for a boost pad.
- Tests cover a level 2 game joining or spectating a room whose level 3 track is current or suggested.
- The spec 28-02 test with a honey track is replaced, honey being retired.

## Answered by the owner
- In multiplayer each phone keeps its own boosts.

## Acceptance scenarios
- **Level 3.** Given a room with a level 2 member, when an open track is set, then `bad_track`.
- **Retired.** Given `create` with a honey `S1`, then `bad_track`.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [ ] `make check` passes
