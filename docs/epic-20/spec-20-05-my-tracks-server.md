---
type: spec
status: Built
epic: "20"
updated: 2026-12-23
---
# Spec 20-05: the server answers my published tracks

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing and saved tracks)
**Deliverable:** backend: one call in `server/` and `api/openapi.json`

## Outcome
A logged-in player's phone can ask for the tracks that player published, each as its newest version.

## Out of scope
Unpublished tracks: the server never has their layout. The game's screens ([[spec-20-06-my-tracks-builder]]).

## Contract
Needs: [[spec-20-01-names-database]] and [[spec-20-02-names-server]].
Provides to [[spec-20-06-my-tracks-builder]]:

**`GET /api/v1/players/{id}/tracks`**, with the token.
- 200 `{ "tracks": [{ "name", "code", "mode", "versions": [fingerprint] }] }`: every named track whose author is this player, by name. `code` and `mode` are the newest version's; `versions` holds the fingerprints of all of them, the newest included. `Cache-Control: private, no-store`.
- 401, 404 `no player`, 400 bad ID, 405 wrong method, and 429 past its own limit of 30 calls a minute per player, which leaves the other calls' limit alone.

## Business rules
- Only the token's own player: another player's token is 401.
- Built-in tracks and tracks of authors who left are in no answer.
- It changes nothing and is not counted with the publishes.
- The log never holds a name or a code.
- It has its own limit of 30 calls a minute, as the own-ghost check does.

## Decided by the agent
- One answer with everything, no pages: publishing is limited to 10 an hour, so lists stay short.
- Fingerprints of older versions, not their layouts: the phone only needs to recognise its own copy.
- An index on `names.author`, made if missing, with no new database format.
- A track whose newest layout a later built-in matches is left out; a match on an older version only is kept.
- Sorted by `name_key`; no named tracks is 200 `{ "tracks": [] }`.
- The call counts as player activity, as every authorised call does.
- `versions` has no promised order, and is read with the tracks in one joined query.
- The version number of `api/openapi.json` goes up.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 9 | A new phone or a second device? | Login brings back the published tracks, at their latest version |
| 23 | Does it share the 10-a-minute limit? | No: its own 30 a minute |

## Acceptance scenarios
- **Mine.** Given two named tracks of mine, one with two versions, then both come back with the newest code and all fingerprints.
- **Others.** Given another player's track, then it is not in my answer.
- **Token.** Given a token of another player, then 401.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `api/openapi.json` and `docs/current/server.md` describe the call
- [ ] `make check` passes
