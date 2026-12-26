---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-06: cross format

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the rules for the cross: a road passed twice in the check and the code
**Guarded:** yes: architecture (a new track code version that the server and shared links read)

## Outcome
A track that crosses itself can be checked, edited by the rules, written as a code, read back and published.

## Out of scope
Racing it ([[spec-32-07-cross-race]]), drawing ([[spec-32-08-cross-drawing]]), placing it ([[spec-32-09-cross-builder]]).

## Contract
Needs: [[spec-32-01-jump-format]] (code `T4`), [[spec-32-03-jump-server]] (accepting by code version).
Provides, additive:
- **Tile** `{ x, y, type: "cross", rotation: 0 }`, one cell, four narrow ports. No flip.
- **`checkTrack`**: the road enters one port and leaves by the opposite one. The same tile object is in `path` twice, once per pass, each with its own `links` entry. `linksOf(path, mode)` returns the same links.
- **`kerbs(tile)`** in `pieces.js`: the road's border lines, four corners for a cross, two lines for every other piece. `onRoad` covers both lanes.
- **Waypoints**: a cross is always a waypoint, both passes.
- **Track code `T5`**, written when the track has a cross: as `T4`, plus `K` = the first pass of a cross. The second pass writes nothing: the walk goes straight through. `MAX_CODE` stays 102.

## Business rules
- All four ends of a cross must join, so a valid track passes it exactly twice.
- A road cannot turn at a cross.
- Items are never on a cross.
- Every valid track has one code; older codes never change; reading never throws.

## Decided by the agent
- Narrow road only.
- A cross cannot be removed as a waypoint.

## Acceptance scenarios
- **Figure of eight.** Given an eight-shaped lap with one cross, then it is valid, the cross is twice in `path`, and its `T5` code reads back the same.
- **Open arm.** Given a cross with one arm joining nothing, then "This piece has an end that leads nowhere".
- **Old codes.** Given the built-in and jump tracks, then their codes are unchanged.
- **Publish.** Given a `T5` code, when published to the server, then it is listed; a member with `tracks: 4` cannot be in a room with it.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
