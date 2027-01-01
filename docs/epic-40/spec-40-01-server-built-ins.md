---
type: spec
status: Complete
epic: "40"
updated: 2027-01-01
---
# Spec 40-01: built-in tracks with objects, on the server

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-40]]
**Pass:** later: changes something shipped
**Deliverable:** backend
**Guarded:** no

## Outcome
A built-in track that holds objects, boost pads, an open table or a table size has its own leaderboard, checked runs and lobby races.

## Out of scope
The new tracks themselves and the reset.

## Contract
Provides: [[spec-40-02-new-tracks]] builds on this.
- A built-in track's identity is its id, `trackId(track, mode)` of `src/game/layers.js` (the code, and its surfaces when it has any), no longer the code alone. Its fingerprint is the SHA-256 of that id, as for a published surfaced track.
- `server/boards.js` and the built-in check of `src/game/lobby.js` use the id. No call, field or database column changes: **additive**. A built-in with no surfaces keeps its fingerprint.

## Business rules
- A player's track with a built-in's road and other objects is not that built-in: it can be published, and a lobby keeps its gates.
- A run on a built-in with objects is checked as any other.
- A board answer for a built-in has `builtIn: true`, no author and no name; a list row also carries its `code` and `surfaces` apart, as for any surfaced track.
- A built-in's row has no author, name or gates of its own, even if a player published that track before the server knew it: each server start clears them and frees the name.

## Decided by the agent
- Scenarios are tested with a track list of the test's own, so this spec stands before the new tracks.
- The server and the lobby check take the built-in list as an argument, `TRACKS` by default.
- `BUILT_IN.code` in `server/boards.js` is the id.
- `roomTrack` and `readTrack` in the lobby compare code and surfaces joined.

## Acceptance scenarios
- **Board.** Given a built-in with objects, when a run is sent for its id's fingerprint, then it is checked and listed with `builtIn: true`.
- **Same road.** Given a player's track with that road and no objects, when published, then it is the player's own.
- **Lobby.** Given a lobby on that built-in, then every phone gets its objects; a player's same road with other gates keeps them.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
Checked live on 2027-01-01, build 504ddf1:
- A two-phone lobby on Teapot raced with its objects on both: by the agent, in an emulated Android on the live site.
- A time on a new track shows on its board: confirmed by the owner.
