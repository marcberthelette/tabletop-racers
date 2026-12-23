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

**Lobby, additive:** `PROTOCOL` stays 2. The game's `hello` gains an optional `tracks: 3`, meaning it reads `T3` codes; absent or lower, it does not. The server's `hello` answer is unchanged, and today's server ignores the field. The game sends it from [[spec-25-04-wide-start-drawing]]; here it is tested with a hand-written `hello`. The server passes each member's value to the lobby rules as an argument, never as a message field, and the rules keep it.
- While a member without it is in the room, spectators included, `create`, `track`, `suggest` or `accept` of a `T3` track is `refused {reason: "bad_track"}`.
- A game without it that joins a room whose track or suggestions include `T3` is closed with 4000 `update`.

## Business rules
- A room never sends a `T3` code to a game that did not say `tracks: 3`.
- Nobody already in a room is removed because of another player's choice.
- A new game on an old server keeps multiplayer; only a `T3` track is refused.
- `T1` and `T2` rooms, boards, fingerprints and names behave as today.

## Decided by the agent
- A wide start track is refused as `bad_track` in a room with an old game, with no new reason or message.
- The old joiner is checked before "full" or "started", and its 4000 does not count as a failed join.
- The lobby rules' output can name sockets to close with 4000.
- One pending `T3` suggestion keeps old games from joining until the host declines it; a game claiming to be old can block `T3` choices while in the room. Both accepted.
- `docs/current/server.md` notes: a wide start cannot be published or raced in a lobby until the server is updated, and rolling it back after a `T3` publish leaves those runs unchecked.
- `tracks` counts only as a number of 3 or more; anything else reads as absent.
- A `T3` suggestion cannot be pending while an old member is in the room, so `accept` needs no extra rule.
- Old games leave `T3` rows out of online lists, so a page may be short and a track whose newest version is `T3` disappears for them until they update. Accepted.
- The lobby rules tell a wide start code by its `T3` prefix, after `readCode` accepts it; the `hello` value is an extra argument of `handle`, kept on the member at `create` or `join`.
- Today's silent ignores run first; a refused `suggest` starts no cooldown; a repeated `join` stays `ignored`; an old spectator is closed like an old racer.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Raise the lobby number, or keep 2 and add a field? | Keep 2 and add the field |
| 2 | Which spec makes the game send `tracks: 3`? | [[spec-25-04-wide-start-drawing]] |

## Acceptance scenarios
- **Publish and judge.** Given a `T3` code, when published with a good run and a cut one from two players through `POST /runs`, then the first is on the board and the second is flagged.
- **Old game.** Given a game without `tracks`, then it creates, joins and races narrow and `T2` tracks.
- **Old member.** Given a room with a member without `tracks`, when a `T3` track is chosen or suggested, then it is refused and the member stays.
- **Old joiner.** Given a `T3` room, when a game without `tracks` joins, then it is closed with 4000.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[server]] and [[multiplayer]] in `docs/current/` describe it
- [ ] `make check` passes
