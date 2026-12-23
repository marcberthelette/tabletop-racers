---
type: spec
status: Specified
epic: "23"
updated: 2026-12-23
---
# Spec 23-05: start grid rules

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** later: changes where shipped races start
**Deliverable:** game rules: eight places behind the line
**Guarded:** no

## Outcome
The rules can put up to 8 cars behind the line with none touching, and computer cars start in those places.

## Out of scope
The Start choice and the player's place on screen ([[spec-23-06-solo-grid]]), lobby races ([[spec-23-04-live-collision]]), more than 3 computer cars.

## Contract
Needs: None.

Provides:
- `src/game/grid.js`: `GRID_PLACES` (8) and `gridPose(path, place)`, giving `{ x, y, heading }` for place 0 (front) to 7 on a lap track.
- `createRace` takes an optional `place`; without it, the start is today's. Additive.
- `createOpponents` takes an optional `playerPlace` (default 0); the computer cars take the other places of 0 to `count`, front to back.

## Business rules
- Place `n` is `n * 0.2` tiles behind the line, measured along the middle of the road, and 0.11 tiles to its left (even `n`) or right (odd `n`), facing along the road.
- No two places touch, by the shape of [[spec-23-01-contact-rules]].
- Places behind the start tile follow the road back onto the tile before it, round a curve included.
- Crossing the line for the first time from the grid counts no lap and shows no "Missed a tile".
- A place changes only where the car starts: a car put back after a fall comes back as today.
- The timer starts at Go for every car, so a back place drives farther.

## Decided by the agent
- Two staggered columns, 0.2 tiles from one car to the next, 0.11 to the side: place 7 is 1.4 tiles back.
- The front place is level with today's start, a little to the left.
- From A to B there is no tile before the start, so those races keep today's start.

## Acceptance scenarios
- **No touching.** Given every built-in lap track, when 8 cars take the 8 places, then no two touch and every centre is on the road.
- **Bend behind.** Given a curve before the start tile, then the back places follow it.
- **First crossing.** Given a car at place 7 driven forward, then no lap counts and no "Missed a tile" shows; its next full lap counts.
- **Computer.** Given 3 computer cars and `playerPlace` 2, then they stand at places 0, 1 and 3, and all finish.
- **No place.** Given no `place`, then the start is today's.

## Definition of done
- [ ] Each scenario passes as a unit test, written first
- [ ] `make check` passes
