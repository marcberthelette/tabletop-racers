---
type: spec
status: Built
epic: "21"
updated: 2026-12-23
---
# Spec 21-03: published waypoints on the server

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: `server/` and `api/openapi.json` (`guarded`: the API contract)

## Outcome
The server keeps a published track's waypoints, checks runs against them, sends them to other phones and lets the author remove more.

## Out of scope
The game's screens. Adding a waypoint back. Waypoints of unpublished tracks.

## Contract
Needs: [[spec-21-01-layer-format]], [[spec-21-02-race-waypoints]], [[spec-20-02-names-server]] and [[spec-20-05-my-tracks-server]].
Provides to [[spec-21-06-server-waypoints-on-phone]] and [[spec-21-08-builder-waypoints]]. `layers` is always a string, `""` for none.
- `PUT /api/v1/tracks/{fingerprint}` takes an optional `layers` (absent is `""`). It is stored when that layout is first published; later calls never change it. Its 200 and 201 answers, `ask` included, gain the stored `layers`. A string that does not read is 400 `{ "error": "bad layers" }` and nothing is stored.
- `PUT /api/v1/tracks/{fingerprint}/layers`, with the token; body `{ id, layers }`. 200 `{ layers }` (also when unchanged). 409 `{ "error": "adds waypoint", "layers" }` when it does not only remove, with the stored string. 403 `not author`, 404 `no track` (unpublished, built in or unnamed), 400 `bad layers`; 401, 404 `no player`, 429, 507 as on the other publish calls.
- Each row of `GET /api/v1/tracks` and of `GET /players/{id}/tracks`, and `GET /api/v1/boards/{fingerprint}/{laps}`, gain `layers`.
- Database: `tracks.layers TEXT NOT NULL DEFAULT ''`, format 10.

## Business rules
- Only the author of the track's name may remove waypoints, and only remove. A track whose author left is fixed.
- Removing keeps every board entry: a run that passed the old waypoints passes the new ones.
- Runs stored before the first publish are checked against the published waypoints in the same write.
- Every later run on the layout is checked against the stored waypoints.
- A removal is one transaction, clears the cached lists and boards, and shares the limit of 10 publishes an hour; a call that changes nothing does not count.
- A built-in track always has every waypoint.
- The log never holds a layers string.

## Decided by the agent
- Removal is its own call, as rename is, so it never needs the code.
- Each version of a named track has its own waypoints.
- The server is updated before the game is published.
- The judge and the board and list answers read `layers` fresh (or drop it with the caches), so a removal counts at once; a test removes, then sends.
- A built-in fingerprint always stores and answers `""`.
- On publish, a non-string, too long or `newer` `layers` is 400 `bad layers`, also for a published layout; with `ask: true` it is ignored.
- Refused publish and removal calls count toward the 10 an hour.
- Removal refusals in order: body, token or player, hourly limit, `no track`, `not author`, `bad layers`, `adds waypoint`; a malformed fingerprint is `no track`.
- A My tracks row carries the newest version's `layers`.
- A run raced before a removal and sent after it is judged by the new waypoints.
- The first publisher's waypoints win, so publishing may drop other players' earlier shortcut runs of that layout.
- The API version in `api/openapi.json` goes up.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 5 | Can waypoints change after publishing? | They can be removed, never added, with a warning that it cannot be undone |

## Acceptance scenarios
- **Publish.** Given a track published with a corner removed, when its board is asked, then `layers` names that corner.
- **First wins.** Given a published layout, when another player publishes it with other layers, then the stored ones are unchanged and answered.
- **Judge.** Given that track, when a run using the shortcut is sent, then it is on the board.
- **Remove.** Given my track with board entries, when I remove a waypoint, then every entry stays.
- **Add.** Given a removed waypoint, when I send layers without it, then 409 and nothing changes.
- **Not mine.** Given another player's track, when I send layers, then 403.
- **Move.** Given a format 9 database, when the server starts, then every track has `""` and nothing is lost.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `api/openapi.json` and `docs/current/server.md` describe the calls
- [ ] `make check` passes
