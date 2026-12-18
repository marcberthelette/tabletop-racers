---
type: spec
status: Complete
epic: "02"
updated: 2026-12-18
---
# Spec 02-01: tile track model

**Status:** Complete — 2026-12-12
**Epic:** [[epic-02]]
**Pass:** first: it built something not yet shipped.
**Deliverable:** the track model in `src/game/track.js`: the tile grid, its check and its JSON, as pure rules with unit tests.

## Outcome
A track is a grid of tiles that the game can check: whether it can be raced as laps or from A to B, what is wrong if not, and the order in which a car must pass its tiles.

## Out of scope
Drawing the track, driving, the builder screen, saving to the phone. Crossings, junctions and bridges.

## Contract
**Provides** (to [[spec-02-02-drive]], [[spec-02-03-race]] and [[spec-02-04-builder]]): `checkTrack(track, "laps" | "aToB")` returning the path or every problem with its cell, `writeTrack(track)` and `readTrack(text)` (the JSON of "Decided by the agent"), the limits `MAX_COLS = 12` and `MAX_ROWS = 8`, and `edges(tile)`.

**Needs:** nothing. Written after the build, from the code as shipped.

## Business rules
- A grid is 1 to 12 columns by 1 to 8 rows. Each cell is empty or holds one tile: a type and a rotation of 0, 90, 180 or 270 degrees clockwise.
- Tile types and their open edges at rotation 0 (north is up):
  - `straight`: north and south.
  - `curve`: south and east.
  - `startFinish`: north and south, like a straight; the race runs northwards across it at rotation 0.
  - `start`: north only, the car leaves northwards. `finish`: south only, the car arrives from the south.
- Two neighbouring tiles connect only when both have an open edge on their shared side.
- **Laps** needs exactly one `startFinish`, no `start` or `finish`, and every tile on one closed loop: each tile connected on both open edges, all reachable from the `startFinish`.
- **A to B** needs exactly one `start` and one `finish`, no `startFinish`, and one path from `start` to `finish` through every other tile, each connected on both open edges.
- Any tile not on the track makes it invalid. A track can be valid for one mode and not the other.
- The check returns either the path (the tiles in race order, starting at the start tile) or every problem found, each with the cell it is about and a plain message the builder can show.
- Tracks become plain JSON with a format version, and read back unchanged. Unknown versions, bad types or rotations and out-of-range sizes are rejected with a problem, never thrown.
- All of this lives in `src/game/` and is deterministic.

## Decided by the agent
- The module is `src/game/track.js`: `checkTrack(track, "laps" | "aToB")`, `writeTrack(track)` and `readTrack(text)`.
- Cells are `x` (column, from the left) and `y` (row, from the top); north is `y - 1`.
- The JSON is `{ "version": 1, "cols", "rows", "tiles": [{ "x", "y", "type", "rotation" }] }`, with only those fields.
- A problem about the whole track, such as a missing start, has `cell: null`; every other problem names its cell.
- Connection and start-piece problems are reported first; the path, and tiles not on it, are worked out only once those are fixed.
- The path is the list of tiles themselves, starting at the start tile, without repeating it at the end of a lap.

## Acceptance scenarios
- **Smallest loop.** Given a 2 by 3 loop of four curves, one `startFinish` and one straight, when checked for laps, then it is valid and the path lists all six tiles in race order from the `startFinish`.
- **Direction.** Given the same loop with the `startFinish` turned 180 degrees, when checked, then the path runs the other way round.
- **Gap.** Given that loop with one tile removed, when checked for laps, then it is invalid with problems naming the cells whose edges now lead nowhere.
- **Turned wrong.** Given that loop with one curve turned 90 degrees, when checked, then it is invalid and names that cell.
- **Stray tile.** Given a valid loop plus one tile elsewhere, when checked, then it is invalid and names the stray cell.
- **Two starts.** Given a loop with two `startFinish` tiles, when checked for laps, then it is invalid saying there must be exactly one.
- **A to B.** Given `start`, three straights and `finish` in a line, when checked for A to B, then it is valid with five tiles in order; checked for laps, it is invalid.
- **Wrong mode tiles.** Given a closed loop with a `start` tile in it, when checked for laps, then it is invalid.
- **Too big.** Given a grid of 13 columns, when read, then it is rejected with a problem.
- **Round trip.** Given any valid track, when written to JSON and read back, then it is equal and checks the same.
- **Bad JSON.** Given JSON with an unknown version or tile type, when read, then a problem is returned and nothing throws.

## Definition of done
- [x] Each scenario is a unit test, written first and seen failing
- [x] `make check` passes, including coverage on `src/game/`
