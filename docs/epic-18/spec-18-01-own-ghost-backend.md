---
type: spec
status: Specified
epic: "18"
updated: 2026-12-22
---
# Spec 18-01: the server gives a player their own ghost

**Status:** Specified — 2026-12-22
**Epic:** [[epic-18]]
**Pass:** later: changes the shipped server
**Deliverable:** backend: one call in `server/`, with `api/openapi.json`.

## Outcome
A logged-in player's phone can get back the ghost of the best time the server holds for them, on any track, published or not.

## Out of scope
Other players' ghosts on unpublished tracks, a list of a player's ghosts or times, any change to what is stored or to the existing calls.

## Contract
**Provides:** [[spec-18-02-ghost-keep-fetch]] builds on this.

`GET /api/v1/players/<id>/ghosts/<fingerprint>/<laps>[?have=<steps>]` with `Authorization: Bearer <token>` of that player. The fingerprint names the track and its mode, as in the board call.

| Answer | When |
| --- | --- |
| 200 `{ "time": <whole steps>, "ghost": "<base64 samples>", "at": [x, y] or null }`, `Cache-Control: private, no-store` | the player has a time with a ghost on that track and laps. The body is the same as `GET /api/v1/ghosts/<entry>` |
| 204, no body | `have` is given and the player's time with a ghost there is not faster than it |
| 400 | `have` is not a whole number above 0, or laps is not a whole number from 1 to the most the server takes |
| 401 | no token, a token not accepted, or another player's |
| 404 `no ghost` | no time or no ghost there, a track the server has never seen, or a fingerprint that is not one |
| 404, as for the other player calls | unknown player |
| 405 | any method but GET |
| 429 | past 30 of these calls a minute for the player, or the address's calls a minute |

**Needs:** None.

## Business rules
- Only the player's own entry is ever answered; no other player's ghost, name or time can be reached through this call.
- `have` is the time of the ghost the caller already holds, so an up-to-date phone downloads nothing.
- It changes nothing: asking twice gives the same answer, and no time, try or ghost is written.
- It has its own limit of 30 a minute per player, so checking ghosts never uses up the 10 that runs, publish and the other calls share. The 60 per address holds as for every call.
- It is answered when the database is full. The only write is the player's last-active time, as for every call with a token.
- The log line has the player's ID as `:id` in the route and no fingerprint, token or body.

## Decided by the agent
- A new call under `players/<id>`, not an extra field on the board: a board answers only published tracks, and its unpublished-track 404 stays as it is.
- The fingerprint, not the code, names the track, so no track layout is sent to get a ghost.

- The log route is `/api/v1/players/:id/ghosts/:track/:laps`: neither the ID nor the fingerprint is logged.
- Checks run in this order: address limit, ID format (400 `bad id`), method, player limit, token, then laps and `have`, then the lookup.
- `have` is digits only and above 0; a value above the longest race is accepted; unknown query parameters are ignored.
- The 204 also carries `Cache-Control: private, no-store`.
- A to B with laps other than 1 is 404 `no ghost`.
- `api/openapi.json` reuses the `BoardGhost` schema and the existing error answers.

## Answered by the owner (2026-12-22)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should an evicted ghost come back on unpublished tracks too? | Yes: add a server call that returns the player's own ghost |

## Acceptance scenarios
- **Own ghost, unpublished track.** Given a player whose run on an unpublished track is stored, when they ask with their token, then the answer is that run's time, ghost and place (server test).
- **Published and built-in.** Given the same on a built-in track, then the answer is the same as for its board entry's ghost (server test).
- **Only your own.** Given player A's token, when B's ID is asked, then 401; when A asks on a track only B has raced, then 404 (server test).
- **Up to date.** Given a stored time of 600 steps, when asked with `have=600` or `have=590`, then 204; with `have=610`, then 200 with the ghost (server test).
- **No ghost.** Given a time stored without a ghost, or no time, then 404 (server test).
- **Bad calls.** Laps 0 or "x", or `have=0`, answers 400, a POST 405, the thirty-first call in a minute 429 while a run still gets through (server test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `api/openapi.json` and [[server]] describe the call
- [ ] `make check` passes
