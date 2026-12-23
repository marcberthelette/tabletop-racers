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
Needs: [[spec-23-01-contact-rules]] gives `touching(a, b)`, used to check that no two places touch.

Provides:
- `src/game/grid.js`: `GRID_PLACES` (8) and `gridPose(path, place)`, giving `{ x, y, heading }` for place 0 (front) to 7 on a lap track.
- `createRace` takes an optional `place`; without it, the start is today's. Additive.
- `createOpponents` takes an optional `playerPlace`; with it, the computer cars take the other places of 0 to `count`, front to back. Without it, their start is today's. Additive.

## Business rules
- Place `n` is `n * 0.2` tiles behind the line, measured along the middle of the road, and 0.10 tiles to its left (even `n`) or right (odd `n`), measured at right angles to the road, facing along the road.
- No two places touch, by the shape of [[spec-23-01-contact-rules]].
- Places behind the start tile follow the road back as many tiles as needed, round a curve included.
- Crossing the line for the first time from the grid counts no lap and shows no "Missed a tile".
- A place changes only where the car starts: a car put back after a fall comes back as today.
- The timer starts at Go for every car, so a back place drives farther.
- A to B tracks have no grid: `place` and `playerPlace` are ignored, even out of range, and the start is today's.
- When every waypoint lies on the tiles between a back place and the line, that car passes them all on the way to its first crossing, so that crossing counts a lap. Accepted.
- A `place` outside 0 to 7, or a `playerPlace` outside 0 to `count`, throws.
- `RULES_VERSION` and the server's check of a run are unchanged.

## Decided by the agent
- Two staggered columns, 0.2 tiles from one car to the next, 0.10 to the side: place 7 is 1.4 tiles back.
- The front place is level with today's start, a little to the left, and laps and "Missed a tile" work there as today.
- The first crossing from the grid stays silent when a push takes the car over the line too.
- `gridPose` is for lap tracks only and throws on a place out of range.
- Computer cars keep their order in `states`, the first taking the frontmost free place.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | A to B races keep today's stacked start, an exception to "every race with other cars"? | Yes |
| 2 | Do computer cars keep today's start until a `playerPlace` is passed? | Yes |
| 3 | A track whose only waypoint is the tile before the line gives places 3 to 7 a lap on first crossing. Allow it? | Yes |

## Acceptance scenarios
- **No touching.** Given every built-in lap track, when 8 cars take the 8 places, then no two touch and every centre is on the road.
- **Bend behind.** Given Toast rack, with a curve before its start tile, then the back places follow it and none touch.
- **First crossing.** Given a car at place 7 driven forward, on a built-in track, then no lap counts and no "Missed a tile" shows; its next full lap counts.
- **Computer.** Given 3 computer cars and `playerPlace` 2, then they stand at places 0, 1 and 3, and all finish; given no `playerPlace`, their start is today's.
- **No place.** Given no `place`, then the start is today's.

## Definition of done
- [ ] Each scenario passes as a unit test, written first
- [ ] `make check` passes
