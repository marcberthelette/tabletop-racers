---
type: spec
status: Specified
epic: "22"
updated: 2026-12-23
---
# Spec 22-01: piece format

**Status:** Specified — 2026-12-23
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

**`pieces.js`**: `footprint(tile)` (its cells), `ports(tile)` (`{ dir: 0..3 north clockwise, cells, width: 1 | 2 }`), `borders(tile)` (two point lists in track coordinates, curves cut into at least 16 segments) and `centre(tile)` (the middle of the road, port to port). The five old types answer them too.

**`checkTrack`** returns, beside `path`, `links`: for each tile of the path the port entered by and the port left by (null before a start and after a finish).

**Builder rules** (`builder.js`): `place`, `move`, `turn`, `flip(track, x, y)` and `tileAt`, where any cell of a footprint means the piece.

**Track code `T2`**: `T2`, one character `B[mode × 4 + first heading]` (`B` is the code alphabet, `mode` 0 laps and 1 A to B), the box's columns and rows (the box round all footprints), the start tile's column and row in it, then one character for every piece after the start in race order, the finish left out for A to B. The character names the move from the port just left:

| Char | From a narrow road | From a wide road |
| --- | --- | --- |
| A | straight | wide straight |
| B | curve left | wide curve left |
| C | curve right | wide curve right |
| D | widen, the road growing to the right (3) | narrow into the left lane |
| E | widen, growing to the left (3 flipped) | narrow into the right lane |
| F | outer turn right (5) | turn right out of the outside lane |
| G | outer turn left (5 flipped) | turn left out of the outside lane |
| H | inner turn right (6) | turn right out of the inside lane |
| I | inner turn left (6 flipped) | turn left out of the inside lane |

"From a wide road" D to I are the same pieces driven from their wide end. `MAX_CODE` is 102.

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

## Acceptance scenarios
- **Old codes stay.** Given the built-in tracks, when their codes are written, then they are the fixed `T1` codes.
- **Round trip.** Given a lap using every new type, flipped and not, at every rotation, when written and read, then the same track comes back.
- **Width must match.** Given a wide port facing a narrow one, or shifted by one cell, when checked, then it is refused at that cell.
- **Overlap.** Given two footprints sharing a cell, when read, then "Two pieces share this cell".
- **Bad text.** Given a `T2` code with an unknown character, a move that leaves the grid or a lap that does not close, when read, then a problem comes back.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
