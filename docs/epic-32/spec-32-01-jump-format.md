---
type: spec
status: Complete
epic: "32"
updated: 2026-12-26
---
# Spec 32-01: jump format

**Status:** Complete — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the rules for what a jump is: shape, track check and track code
**Guarded:** yes: architecture (a new track code version that the server and shared links read)

## Outcome
A track with a jump, with or without another road through its gap, can be checked, edited by the rules, written as a code and read back.

## Out of scope
Flying ([[spec-32-02-jump-race]]), drawing ([[spec-32-04-jump-drawing]]), the builder's screen ([[spec-32-05-jump-builder]]).

## Contract
Provides to the other jump specs, in `src/game/`. Additive: every track without a jump checks and writes exactly as today.

**Tile** `{ x, y, type: "jump", rotation, skip?: never }`. Unturned it is 1 column by 3 rows: ramp cell (0,0), **gap** cell (0,1), ramp cell (0,2). `footprint` is the two ramp cells only, so the gap is free for any other piece or bare table. `sizeOf` is 1×3 (3×1 turned). Rotation 0 and 90 only; 180 and 270 read as 0 and 90. No flip.

**`ports`**: two narrow ports, north of (0,0) and south of (0,2). The sides of the ramps that face the gap are not ports.

**`pieces.js`**: `borders` and `centre` run from the south port across the gap to the north port as for a straight (lines x = 0.25 and x = 0.75); `jumpParts(tile)` returns `{ ramps: [{ x, y }, { x, y }], gap: { x, y } }` in track coordinates, the north ramp first (west when turned).

**`checkTrack`**: the jump is one entry of `path`, with its `links` as a straight's.

**Waypoints**: a jump is always a waypoint; `toggleWaypoint` leaves it, and layers that mark it gone read as bad.

**Track code `T4`**, written when the track has a jump (and nothing newer): as `T2`, plus the character `J` = jump, driven straight, from a narrow road. The character after `T4` is `B[wide start × 8 + mode × 4 + heading]`; a wide start with A to B is refused. `MAX_CODE` stays 102. A `T1`–`T3` code never changes.

**`builder.js`**: `place`, `move`, `turn`, `remove`, `tileAt` treat the two ramp cells as the piece; the gap cell is whatever lies there. `place` and `move` remove only pieces overlapping a ramp cell.

## Business rules
- A port joins only a port of the same width on the facing cell.
- The road through a gap is checked like any road; it needs no link to the jump.
- Both ramp cells lie inside the grid; two footprints never share a cell.
- Every valid track has one code; reading refuses any other spelling and never throws.
- A game that does not know `T4` reports the link as made by a newer version, as today.

## Decided by the agent
- The jump is one piece of three cells with a one-cell gap. Its shape is fixed once a jump track is published.
- Both ends are ramps, so the piece has no direction of its own.
- The gap may also be bare table.
- A jump cannot be removed as a waypoint: it must be flown.
- The narrow road only.
- A jump holds no speed boost pad.
- The "newer version" pattern in `layers.js` and `link.js` moves to `T[05-9]`, so a bad `T4` code reads as bad.
- A boost pad on a jump reads as bad in layers; `readTrack` drops it, and `skip`.
- `isWaypoint` is always true for a jump and `toggleWaypoint` answers `locked`; a jump is not added to `isLine`.
- `turn` wraps at 180 degrees, as for the wide straight.
- `ports` lists the south port first.
- Two older tests that called `T4` a newer version now use `T5`.
- The gap takes any piece, the start/finish or another jump's ramp included.

## Acceptance scenarios
- **Old codes stay.** Given the built-in tracks, when their codes are written, then they are unchanged.
- **Road in the gap.** Given a lap whose road runs straight through a jump's gap, when checked and written and read, then the same track comes back as a `T4` code.
- **Empty gap.** Given a lap with a jump over bare table, then it is valid.
- **Gap is not a join.** Given a road that ends at a ramp's gap side, then "This piece has an end that leads nowhere".
- **Always a waypoint.** Given a jump, when its waypoint is toggled, then the track is unchanged.
- **Bad text.** Given a `T4` code with an unknown character or a jump leaving the grid, then a problem comes back.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `make check` passes
