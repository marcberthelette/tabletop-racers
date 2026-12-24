---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-07: published surfaced tracks

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the HTTP API
**Guarded:** no: additive to the API (the epic's pull request is guarded anyway)

## Outcome
The server publishes surfaced tracks, each with its own name and leaderboards.

## Out of scope
The lobby ([[spec-27-08-lobby-server]]) and any screen.

## Contract
Additive to the API of [[spec-09-06-shared-boards]] and [[spec-20-02-names-server]]; needs [[spec-27-01-surface-format]].
- `PUT /api/v1/tracks/<fingerprint>`: the body may carry `surfaces` (an `S1` section). The fingerprint is of the track id. 400 `bad layers` when it does not read for the code.
- `layers` stays waypoints only: an `S1` in it, on a publish or on `PUT .../layers`, is 400 `bad layers`, so a published track's surfaces never change.
- The stored `code` of a surfaced track is its id, so the database format does not change.
- Every answer that carries a `code` sends the plain code and, for a surfaced track, a new `surfaces` field.
- The track list and my tracks include surfaced tracks only when the request has `surfaces=1`, so an older game never gets one.
- `of` is refused (400 `bad surfaces`) when the two layouts' surfaces differ.
- Only the track list and my tracks carry `code`, so only they get `surfaces`; `ask` sends `surfaces` too.
- The judge and `PUT .../layers` read the stored id with `readTrackId`.
- `surfaces=1` is also taken by `/tracks/authors`. `api/openapi.json` and `docs/current/server.md` are updated.

## Business rules
- A surfaced track never shares a board, name version or result with its plain layout.
- Publishes keep today's limit of 10 an hour per player.
- Run `make server` before `make publish`.

## Decided by the agent
- Anyone may publish their surfaced version of another player's layout, and is its author.
- A surfaced version of a built-in layout is an ordinary published track.
- Empty `surfaces` counts as absent; a bad or newer one is 400 `bad layers`.
- Any other value of the `surfaces` query is refused; the list filters before paging and caches per flag.
- All versions of a named track have the same surfaces; an edit that shifts items needs a new name.
- The check scenario also refuses an invalid run on a surfaced track.

## Acceptance scenarios
- **Two boards.** Given a published layout, when its honey version is published and raced, then each board holds only its own times.
- **Older game.** Given a list asked without `surfaces=1`, then no surfaced track is in it.
- **Version.** Given `of` a plain track with a surfaced body, then 400.
- **Fixed surfaces.** Given a published plain track, when `S1` is sent in `layers`, then 400 and nothing changes.
- **Check.** Given a valid run on a surfaced track, then it is stored.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
