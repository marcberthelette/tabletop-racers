---
type: spec
status: Specified
epic: "20"
updated: 2026-12-23
---
# Spec 20-05: the server answers my published tracks

**Status:** Specified — 2026-12-23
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
- 401, 404 `no player`, 429 as on the other calls.

## Business rules
- Only the token's own player: another player's token is 401.
- Built-in tracks and tracks of authors who left are in no answer.
- It changes nothing and is not counted with the publishes.
- The log never holds a name or a code.

## Decided by the agent
- One answer with everything, no pages: publishing is limited to 10 an hour, so lists stay short.
- Fingerprints of older versions, not their layouts: the phone only needs to recognise its own copy.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 9 | A new phone or a second device? | Login brings back the published tracks, at their latest version |

## Acceptance scenarios
- **Mine.** Given two named tracks of mine, one with two versions, then both come back with the newest code and all fingerprints.
- **Others.** Given another player's track, then it is not in my answer.
- **Token.** Given a token of another player, then 401.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `api/openapi.json` and `docs/current/server.md` describe the call
- [ ] `make check` passes
