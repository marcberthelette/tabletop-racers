---
type: spec
status: Specified
epic: "25"
updated: 2026-12-23
---
# Spec 25-03: wide start server

**Status:** Specified — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the backend: publishing, judging and lobbies for `T3` tracks
**Guarded:** yes: architecture (the lobby protocol)

## Outcome
A wide start track can be published, timed on a board and raced in a lobby. People on the old game keep playing.

## Out of scope
Any database change or new data about a player.

## Contract
Needs: [[spec-25-01-wide-start-format]] gives `readCode` for `T3`; [[spec-25-02-wide-start-race]] gives `checkRun`.
Provides to the game: every call that takes a track code takes a `T3` code, with the same requests, answers and errors.

**Lobby, additive:** `PROTOCOL` becomes 3 and the server also accepts 2, answering `hello` with the number the game sent. The lobby rules keep each member's number (absent reads as 2).
- While a member with 2 is in the room, `create`, `track`, `suggest` or `accept` of a `T3` track is `refused {reason: "bad_track"}`.
- A game with 2 that joins a room whose track or suggestions include `T3` is closed with 4000 `update`.

## Business rules
- A room never sends a `T3` code to a game that says 2.
- Nobody already in a room is removed because of another player's choice.
- `T1` and `T2` rooms, boards, fingerprints and names behave as today.

## Decided by the agent
- Accepting both numbers, so the server can be updated before the game is published and old games keep multiplayer.
- A wide start track is refused as `bad_track` in a room with an old game, with no new reason or message.
- `docs/current/server.md` notes: update the server before publishing; rolling it back after a `T3` publish leaves those runs unchecked.

## Acceptance scenarios
- **Publish and judge.** Given a `T3` code, when published with a good run and a cut one, then the first is on the board and the second is flagged.
- **Old game.** Given a game saying 2, then it creates, joins and races narrow and `T2` tracks.
- **Old member.** Given a room with a member saying 2, when a `T3` track is chosen or suggested, then it is refused and the member stays.
- **Old joiner.** Given a `T3` room, when a game saying 2 joins, then it is closed with 4000.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[server]] and [[multiplayer]] in `docs/current/` describe it
- [ ] `make check` passes
