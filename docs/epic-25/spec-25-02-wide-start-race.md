---
type: spec
status: Specified
epic: "25"
updated: 2026-12-23
---
# Spec 25-02: wide start race rules

**Status:** Specified — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the race, run check, grid, computer cars and live-race rules over the wide start
**Guarded:** no

## Outcome
A lap race starts, counts laps and finishes correctly on a wide start/finish.

## Out of scope
Drawing and screens ([[spec-25-04-wide-start-drawing]]), the server ([[spec-25-03-wide-start-server]]).

## Contract
Needs: [[spec-25-01-wide-start-format]] gives the piece and `isStartFinish`.
Provides: `createRace`, `startPose`, `respawnPose`, `gridPose`, `freeLap`, `checkRun`, `createOpponents` and `createRemotes`, same names and arguments, working on a track with `wideStartFinish`.

## Business rules
- The line runs across the whole road, through the middle of the piece.
- Without a grid place, the car starts in the middle of the road on the line.
- A lap counts when the line is crossed forwards anywhere on the piece's two cells.
- The grid places are as on a narrow start: the same offsets from the middle of the road ([[spec-23-05-grid-rules]]).
- No existing track drives differently: `RULES_VERSION` stays.

## Decided by the agent
- The grid stays two close columns in the middle of the wide road, not spread across it.
- Both cells count as the line, and the car has left it only when off both (`race.js`, `liverace.js`).
- `liverace.js` tells a lap race by `isStartFinish`; `startPose` uses the middle of the whole piece.
- Tested at all four rotations: grid and computer cars with a bend or widening behind the start, a fall back to the start, and a recorded lap crossing on the second cell.

## Acceptance scenarios
- **Either side.** Given a race on a wide start, when the line is crossed on either of its two cells, then the lap counts.
- **Run check.** Given a recorded lap, then `checkRun` accepts it.
- **Grid.** Given 8 places on a wide start, then none touch and all are on the road and behind the line.
- **Computer cars.** Given a wide start track, then each level finishes without falling.
- **Fall.** Given a fall before any other piece is passed, then the car comes back on the start facing the race direction.
- **Unchanged.** Given today's recorded-controls tests, then the times are the same.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
