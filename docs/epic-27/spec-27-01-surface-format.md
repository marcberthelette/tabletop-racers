---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-01: surfaces as part of a track

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** rules: the surface layer and the track's identity in `src/game/`
**Guarded:** no: additive to the layers format (the epic's pull request is guarded anyway)

## Outcome
A track can carry surfaces and objects on its pieces, and a track with them is a different track from the same layout without.

## Out of scope
Their effect on driving ([[spec-27-02-surface-driving]], [[spec-27-03-objects]]), drawing and any screen.

## Contract
Provides to every other spec of [[epic-27]], pure, in `src/game/`:
- A tile may have `item`: `"honey"`, `"milk"`, `"juice"`, `"crumbs"`, `"cereal"`, `"cupLeft"` or `"cupRight"` (left and right as seen driving the way of the race). Absent means a clean piece. `writeTrack` and `readTrack` keep it.
- A new section of the layers string of [[spec-21-01-layer-format]], `S1`: one URL-safe base64 character for each piece from place 1 of the race order (0 clean, then 1 to 7 in the order above), with trailing clean characters cut. No section when every piece is clean. `writeLayers` writes `W1` before `S1`; `readLayers` sets both `skip` and `item`.
- `surfacesOf(layers)`: the `S1` section alone, or `""`.
- `trackId(track, mode)`: `writeCode(track, mode)`, plus `"." + S1 section` when the track has items; null when the track cannot be raced. `readTrackId(id, at?)` makes the track again, never throws, and answers `{ ok: true, mode, track }` or `{ ok: false, reason: "bad" | "newer" }`.
- `waypointsOf(layers)`: the `W1` section alone, or `""`.
- `onlyRemoves` is false when the surfaces of the two strings differ.
- `MAX_LAYERS` grows to hold both sections.
- The server's HTTP API takes and sends waypoints only in `layers` and surfaces only in `surfaces` ([[spec-27-07-server]]): `PUT` of a track or its layers answers 400 `bad layers` to an `S1` in `layers`.

Needs: nothing.

## Business rules
- A track with no item has the same code, id, fingerprint, link, best times and board as today.
- Two tracks with the same layout and different surfaces have different ids. Waypoints are not part of the id, as today.
- `writeCode` and `readCode` are unchanged.
- The start/finish, start and finish pieces never hold an item.
- The surfaces of a published track can never change.
- One set of surfaces has one spelling, `W1` before `S1`; any other is `bad`. A value above 7 is `newer`.

## Decided by the agent
- A piece holds one item, and a surface covers the whole piece; no per-cell painting.
- Items are places in the race order, so a surfaced track turned or mirrored is another track, as its code already is.
- `readTrack` drops an unknown `item`; writing ignores an `item` on a start/finish, start or finish piece.
- `MAX_LAYERS` is both longest sections plus the dot.
- The phone joins a server's waypoints with the track's `S1` before reading them, so saved items are kept ([[spec-27-05-keep-and-share]]).
- `readLayers` takes items from the text alone, so text without `S1` clears them; `writeLayers` writes `S1` also with no waypoint removed.
- `readTrackId` answers `newer` for an unknown code or section version, and `bad` for `W1` in an id or a trailing dot.
- `surfacesOf` and `waypointsOf` only pick out their section; `readLayers` validates.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Is a track with surfaces the same track? | No: surfaces are part of its unique identifier, with its own leaderboard |
| 2 | Can the server's `layers` field carry surfaces? | No: waypoints only, surfaces go in `surfaces` |

## Acceptance scenarios
- **Plain unchanged.** Given each built-in track, when its id is written, then it equals its code.
- **Two tracks.** Given one layout with and without honey, when their ids are written, then they differ and their codes are equal.
- **Round trip.** Given a track with one of each item and a removed waypoint, when its id and layers are written and read, then items and waypoint come back.
- **Refused.** Given an item on the start/finish, a trailing clean character or a piece past the end, then `bad`; given value 8, then `newer`.
- **Only waypoints.** Given two layers strings with different surfaces, when compared, then `onlyRemoves` is false.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
