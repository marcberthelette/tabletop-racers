---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-05: keeping and sharing surfaced tracks

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: storage, best times, ghosts and links by track id
**Guarded:** no

## Outcome
A surfaced track can be saved, raced with its own best times and ghost, and shared by a link.

## Out of scope
Editing items ([[spec-27-06-builder]]) and anything through the server ([[spec-27-09-published-on-phone]]).

## Contract
Needs: `trackId`, `readTrackId` and `layers` from [[spec-27-01-surface-format]].
A server answer's `layers` (waypoints only) is joined with the saved track's `S1` before it is read, so items are kept.
Provides: everything the phone keeps or sends by a track's code (best times, ghosts, one saved track per track, the fingerprint) uses the track id. A saved entry with items is entry version 5. The link stays `#t=<code>.<layers>`.
- The saved entry keeps the plain `code`, with `W1.S1` in `layers`; times, ghosts, `pub` and storage calls use the id (`isTrackCode` must accept it).
- Links are the plain code plus `layers`.

## Business rules
- A plain track's saved data is untouched.
- An older game keeps a version 5 entry and says "Saved by a newer version: reload".
- Publish is not offered for a surfaced track until [[spec-27-09-published-on-phone]].

## Decided by the agent
- "This track already exists" compares ids, so a layout with honey saves beside the same layout without.
- A surfaced copy of a built-in track is a saved track of the player's.
- Sharing a surfaced copy of a built-in keeps its items.
- The waypoint record and anything sent to the server hold `waypointsOf(layers)` only.
- A save that changes surfaces drops `pub`.
- A version 5 entry with an unreadable `S1` is never loaded as the plain track; a bad `W1` alone keeps the items and every waypoint.
- Surfaced tracks are not offered in the lobby until [[spec-27-10-lobby-screens]].
- In memory a track's `code` is the id; the plain code is only in the saved entry and the link. Loading, merging and removing compare ids, so plain and honey copies both survive a reload (tested); stored keys are read with `readTrackId`.
- A server's waypoints are joined with the id's `S1`, for unsaved tracks too.
- Tests that use entry version 5 as "from the future" move to 6.
- A surfaced last-raced track leaves the lobby on Short loop until [[spec-27-10-lobby-screens]].

## Acceptance scenarios
- **Own times.** Given a best on a layout, when its honey version is raced, then it starts with no best and the plain best is unchanged.
- **Link.** Given a shared surfaced track, when opened on another phone, then it is added with its items.
- **Old game.** Given a version 5 entry read by today's reader, then it is kept and not shown as broken.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
