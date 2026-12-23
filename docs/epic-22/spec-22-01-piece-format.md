---
type: spec
status: Complete
epic: "22"
updated: 2026-12-23
---
# Spec 22-01: piece format

**Status:** Complete — 2026-12-23
**Epic:** [[epic-22]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the rules for what the pieces are: shapes, connections, the track check and the track code

## Outcome
A track with wide pieces can be checked, edited by the rules, written as a code and read back.

## Out of scope
Driving on them ([[spec-22-02-race-rules]]), drawing ([[spec-22-04-drawing]]), the builder's screen ([[spec-22-05-builder]]).

## Contract
Provides to all the other specs, in `src/game/`.

**A tile** is `{ x, y, type, rotation, flip?, skip? }`. `x, y` is the top-left cell of its footprint as placed. `flip: true` mirrors the unturned shape left to right, before `rotation`.

**Types**, unturned, sizes as columns by rows, `x` east and `y` south in cells from the footprint's top-left. A narrow port is one cell side with a road 0.5 wide in its middle. A wide port is two cell sides in a line with a road 1.5 wide centred on them. Curves below are cubic Béziers `(p0, c1, c2, p1)` and arcs are round the given centre.

| Picture | `type` | Size | Ports | Road borders |
| --- | --- | --- | --- | --- |
| 1 | `wideStraight` | 2×1 | wide south, wide north | lines x = 0.25 and x = 1.75 |
| 2 | `wideCurve` | 2×2 | wide south, wide east | arcs round (2,2), radius 1.75 and 0.25 |
| 3 | `widen` | 2×2 | narrow south of cell (0,1), wide north | line x = 0.25; (0.75,2) (0.75,1) (1.75,1) (1.75,0) |
| 5 | `outerTurn` | 2×2 | narrow south of cell (0,1), wide east | arc round (2,2) radius 1.75; (0.75,2) (0.75,1.65) (1.4,1.75) (2,1.75) |
| 6 | `innerTurn` | 2×2 | narrow south of cell (1,1), wide east | (1.25,2) (1.25,1) (1.35,0.25) (2,0.25); arc round (2,2) radius 0.25 |

`flip` is allowed on `widen`, `outerTurn` and `innerTurn` only. `wideStraight` uses rotation 0 and 90 only, as written by the check and the code; 180 and 270 read as 0 and 90.

**`pieces.js`**: `footprint(tile)` (its cells, `[{ x, y }]` in track coordinates), `ports(tile)` (`{ dir: 0..3 north clockwise, cells, width: 1 | 2 }`, `cells` as in `footprint`), `borders(tile)` (two point lists in track coordinates, left then right, curves cut into at least 16 segments) and `centre(tile)` (the middle of the road: a point list from one port to the other). `borders` and `centre` run from the unturned south port, and left and right are as seen travelling that way, after any flip; use `links` to reverse them, never assume the direction. For `start` and `finish` pieces (`startFinish` is a two-port straight), they run from the middle of the cell to the single port. The five old types answer them too.

**`checkTrack`** returns, beside `path`, `links`: an array parallel to `path`, each entry `{ in, out }`, holding the port objects from `ports()`: the port entered by and the port left by (null before a start and after a finish).

**Builder rules** (`builder.js`): `place`, `move`, `turn`, `flip(track, x, y)` and `tileAt`, where any cell of a footprint means the piece.
- `place(track, x, y, type)` and `move(..., x, y)` take the wanted top-left cell, shift the footprint inside the grid and remove every piece it overlaps. `move` takes any cell of the piece as its source and keeps `flip`.
- `remove` works from any cell of a footprint.
- `turn` keeps the top-left cell unless it has to shift to stay inside the grid. If it would overlap another piece, it returns the track unchanged.
- `flip` returns the same track for a piece that cannot be flipped.
- `sameTiles`, `sameEdit` and the prop seed include `flip`, so a flip counts as an unsaved change. Old tracks keep the same seed.

**Track code `T2`**: `T2`, one character `B[mode × 4 + first heading]` (`B` is the code alphabet, `mode` 0 laps and 1 A to B), the box's columns and rows (the box round all footprints), the start tile's column and row in it, then one character for every piece after the start in race order, the finish left out for A to B. The character names the move from the port just left:

| Char | From a narrow road | From a wide road |
| --- | --- | --- |
| A | straight | wide straight (1) |
| B | curve left | wide curve left (2) |
| C | curve right | wide curve right (2) |
| D | widen, the road growing to the right (3) | narrow into the left lane (3 flipped) |
| E | widen, growing to the left (3 flipped) | narrow into the right lane (3) |
| F | outer turn right (5) | turn right out of the outside lane (5 flipped) |
| G | outer turn left (5 flipped) | turn left out of the outside lane (5) |
| H | inner turn right (6) | turn right out of the inside lane (6 flipped) |
| I | inner turn left (6 flipped) | turn left out of the inside lane (6) |

Letters name the driver's move, not the piece: from a wide road, D to I use the piece shown in the last column, driven from its wide end.

`MAX_CODE` is 102.

**Lobby message limit**: 512 bytes, up from 256, in `src/game/lobby.js` and `server/live.js`, so a room with the longest `T2` code can be created. `PROTOCOL` 2 is [[spec-22-03-server]]'s, released together.

**Layers**: unchanged format (bit per place of the race order). Every new type may be skipped.

## Business rules
- A port joins only a port of the same width on exactly the facing cells.
- A footprint lies inside the grid and no two footprints share a cell, road or not.
- A track with only the five old types writes exactly the `T1` code it does today. One with any new type writes `T2`. Every valid track has one code, and reading refuses any other spelling and never throws.
- Laps still need one start/finish, A to B one start and one finish.
- `writeTrack` and `readTrack` keep `flip`.

## Decided by the agent
- A new code is `T2` only when a new type is used, so no existing code, best time or board changes.
- Curve shapes are the ones on the approved picture.
- `onRoad` ([[spec-22-02-race-rules]]) keeps today's exact formula for the five old types: polygon borders cannot reproduce the rounded end on start and finish pieces.
- `boxOf` uses footprints, because the server, storage and track pictures call it.
- `toggleWaypoint` and `isWaypoint` accept the new types.
- `link.js` reads only `^T[03-9]` as a newer version, so a bad `T2` code is reported as bad.
- `readTrack` refuses `flip: true` on a type that cannot be flipped, and writes `flip` only when true.
- `readTrack` and the builder store a wide straight at 180 or 270 as 0 or 90, so a round trip compares equal.
- A later batch of pieces uses `T3`, not new letters in `T2`, so older games report "newer".
- `api/openapi.json` `PublishBody.code` `maxLength` goes from 39 to 102.
- `readLayers` keeps `flip` (`marked()` in `layers.js` rebuilds tiles), with a test.
- `edges()` stays for the old types only; new types go through `ports()`. Other files change only as far as type-checking needs.
- The track JSON stays `version: 1`; saved entries get version 3 in [[spec-22-04-drawing]].
- `ports().cells` are in ascending `y`, then `x`; callers do not rely on the order.
- A problem's `cell` for a new piece is its top-left, which `tileAt` resolves to the whole footprint; for an overlap, the later piece's.
- `centre` for `widen`, `outerTurn` and `innerTurn` is the midpoint of the two borders' points at equal parameter, at least 16 segments.
- `links.in` is the start of `borders` and `centre` when its `dir` is the unturned south port's after rotation.
- `readTrack` ignores a `flip` that is not a boolean, as it does `skip`.
- The tests that pin 256 bytes move to 512.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | From a wide road, which piece does each of D to I mean? | As recommended: letters name the driver's move. D = widen flipped, E = widen, F = outer flipped, G = outer, H = inner flipped, I = inner |
| 2 | May the lobby's message limit rise from 256 to 512 bytes? | Yes, as recommended |

## Acceptance scenarios
- **Old codes stay.** Given the built-in tracks, when their codes are written, then they are the fixed `T1` codes.
- **Round trip.** Given a lap using every new type, flipped and not, at every rotation, when written and read, then the same track comes back.
- **Width must match.** Given a wide port facing a narrow one, or shifted by one cell, when checked, then it is refused at that cell.
- **Overlap.** Given two footprints sharing a cell, when read, then "Two pieces share this cell".
- **Bad text.** Given a `T2` code with an unknown character, a move that leaves the grid or a lap that does not close, when read, then a problem comes back.

## Definition of done
- ~~Each scenario passes as a test, written first~~ → accepted: the owner accepted on 2026-12-23 that tests exist and pass, but not all were seen failing first
- [x] `make check` passes

## Status notes

The piece and code tests were written first but not run red before the code; the owner accepted that.
