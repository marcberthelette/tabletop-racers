---
type: spec
status: Complete
epic: "34"
updated: 2026-12-29
---
# Spec 34-02: table sizes on the server and in a lobby

**Status:** Complete — 2026-12-29
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** backend: the server and the lobby accept every table size
**Guarded:** no

## Outcome
A Small or Large track can be published, have a board and be raced in a friends' lobby.

## Out of scope
Any new call, field or database column.

## Contract
Needs: the reader, `TABLES`, `MAX_COLS`, `MAX_ROWS` of [[spec-34-01-table-size-format]].
Gives: every call that takes a `code`, `surfaces` or `table` accepts the new values, with the same requests, answers and errors; `table` may be up to `[16, 10]`. A run is checked on the table its track's id says, with its pieces at the run's `at` when it has one; a sent `table` is validated, a run whose layout does not fit it is still refused, and it is otherwise ignored. A `T7` code is published with `surfaces` carrying the Large bit; a bare `T7` answers 400 `bad code`. A lobby track that is not Medium needs `hello.surfaces` 4 from every member, and a `T7` code needs `hello.tracks` 7, else the lobby's existing "a game must update" answer.
The readers are those of [[spec-34-01-table-size-format]]; this spec adds `hello.surfaces` 4 to the lobby's `itemsLevel`, the run's table rule, the OpenAPI file and tests. A game that must update gets today's answers: `refused` / `bad_track` on create, track, suggest, leg and accept, close 4000 `update` on join. `api/openapi.json` says so, with the new limits: `code` 166, waypoint `layers` 48, `surfaces` 400, `table` `[16, 10]`, and drops its wording that the server checks a fall against the table's edge. Additive: nothing accepted today is refused.

## Business rules
- The server is updated (`make server`) before the game that sends these values is published.
- Every message of a lobby stays within its frame limit with the longest code and layers.
- Every value is limited as today, to the new limits.

## Answered by the owner
None

## Decided by the agent
- Table sizes use the existing version gates (`hello.tracks`, `hello.surfaces`); `PROTOCOL` stays 2.

## Acceptance scenarios
- **Publish Large.** Given a `T7` code with the Large bit, when published, then it is stored and its board answers.
- **Too big table.** Given `table` `[17, 10]`, then 400.
- **Old phone.** Given a member whose game says `hello.surfaces` 3, when the host picks a Small track, then it is refused as other unreadable tracks are.
- **Run check.** Given a run on a published Small track, then it is checked on 8 by 6.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the code was written with or ahead of its tests)
- [x] `api/openapi.json` describes the new values
- [x] `docs/current/` says how it works now
- [x] `make check` passes
