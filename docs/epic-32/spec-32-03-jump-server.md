---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-03: jump server

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the backend: publishing, judging and lobbies for jump tracks
**Guarded:** yes: architecture (the lobby protocol gains a field, additive)

## Outcome
A jump track can be published, searched, timed on a board and raced in a lobby.

## Out of scope
Any change to the database schema or to what is kept about a player.

## Contract
Needs: [[spec-32-01-jump-format]] gives `readCode` for `T4`; [[spec-32-02-jump-race]] gives `checkRun` and the `a` field.
Provides to the game, all additive (`PROTOCOL` stays 2):
- Every call that takes a track code takes a `T4` code, with today's requests, answers and errors. `api/openapi.json` says so.
- `hello.tracks` is the highest code version the game reads. A member reads a room's track, list and tournament legs when that number is at least the code's version (versions 1 and 2 are read by all). The lobby otherwise answers as it does today for a wide start track.
- `pos` takes an optional `a: 1` and passes it on; any other value is dropped.

## Business rules
- The version rule covers later codes (`T5`, `T6`) with no further server change.
- In a lobby, an older game never gets a code it cannot read.
- The online track list and My tracks send `T4` tracks to every game; an older game skips the rows it cannot read, as for `T3`.
- An invalid run is flagged and kept off the board, as today.
- `T1`–`T3` tracks, fingerprints and boards are untouched.

## Decided by the agent
- The server is updated before the game is published.
- The code version is the character after `T`, once `readCode` has accepted the code.
- `a` is passed on only when exactly `1`, as `b` is.
- [[server]] notes that rolling the server back after a `T4` publish leaves those runs unchecked.
- The version rule is tested below and at the code's version, tournament legs and late joiners included.
- `a: 1` is passed on for any room track.
- `server/live.js` reads `hello.tracks` as today; one version comparison in `lobby.js` serves create, join, pick, suggest and tournament legs.
- [[server]] notes that the server is updated before the jump game is published.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | May the online list and My tracks send `T4` to older games, which skip it? | Yes, as for `T3` |

## Acceptance scenarios
- **Publish.** Given a valid `T4` code, when published and asked for, then it is listed.
- **Judge.** Given a good run and a cut one on it, then the first is on the board and the second is flagged.
- **Lobby.** Given members with `tracks: 4`, then a `T4` track can be picked and raced, and `a: 1` reaches the others.
- **Older game.** Given a member with `tracks: 3`, then the host cannot pick a `T4` track, and such a game cannot join a room that holds one.
- **Lists.** Given a published `T4` track, when the list or My tracks is asked for, then it is in the answer whatever game asks.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[server]] and [[multiplayer]] in `docs/current/` describe it
- [ ] `make check` passes
