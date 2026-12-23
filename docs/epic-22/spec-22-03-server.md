---
type: spec
status: Built
epic: "22"
updated: 2026-12-23
---
# Spec 22-03: server

**Status:** Built — the iPhone browser run is CI's (2026-12-23)
**Epic:** [[epic-22]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the backend: publishing, boards, judging and lobbies for wide tracks

## Outcome
A wide track can be published, searched, timed on a board and raced in a lobby.

## Out of scope
Any change to the database schema or to what is kept about a player.

## Contract
Needs: [[spec-22-01-piece-format]] gives `readCode` for `T2`, `MAX_CODE`, `readLayers` on the new piece types and the 512-byte lobby message limit; [[spec-22-02-race-rules]] gives `checkRun`.
Provides to the game: every call that takes a track code takes a `T2` code, with the same requests, answers and errors as `T1`. The lobby's `PROTOCOL` becomes 2: a game saying another number is closed with 4000 `update`, as today.

## Business rules
- A published `T2` track's runs are judged like any other: an invalid run is flagged and stays off the board.
- A `T2` code longer than `MAX_CODE`, or one that does not read, is refused as a bad code is today.
- `T1` fingerprints, boards and names are untouched.

## Decided by the agent
- `PROTOCOL` goes to 2, so an old game is asked to reload instead of being sent a room track it cannot read.
- The server is updated at the same time as the game is published, not days before, because of the protocol change.
- The tests that pin protocol 1 move to 2.
- `docs/current/server.md` notes that `make server` waits for the game's publish, and that rolling the server back after a `T2` publish leaves those runs unchecked; no code for it.
- `docs/current/multiplayer.md` gets the new protocol number in it and in its close-code row.
- REST answers stay as they are: an old game already drops online rows it cannot read.

## Acceptance scenarios
- **Publish.** Given a valid `T2` code, when published and asked for, then it is listed with its name and code.
- **Judge.** Given a good run and a cut one on it, then the first is on the board and the second is flagged.
- **Lobby.** Given a host picking a `T2` track, then every member gets the code and the race starts.
- **Old game.** Given a `hello` with protocol 1, then the socket closes with 4000.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[server]] and [[multiplayer]] in `docs/current/` describe it
- [ ] `make check` passes
