---
type: spec
status: Built
epic: "21"
updated: 2026-12-23
---
# Spec 21-02: race through waypoints

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** rules: the race, the run check and live places in `src/game/`

## Outcome
A race asks only for the waypoints, in order: a player may cut past any other tile, over the grass if they like.

## Out of scope
Editing, saving and sending waypoints. New drawing on the race screen. Computer cars that take shortcuts.

## Contract
Needs: the `skip` tiles of [[spec-21-01-layer-format]].
Provides to [[spec-21-03-server-waypoints]] and [[spec-21-05-keep-and-share]]: `createRace` and `checkRun` take a track with `skip` tiles and honour it; their arguments do not change. `createRemotes(path)` of `src/game/liverace.js` keeps its arguments and reads `skip` from the path.

## Business rules
- Waypoints count in race order, only the next one, when the middle of the car enters its square. The lap counts at the line once all have counted.
- `state.next` is the place in the race order of the next waypoint, or the path's length when all have counted.
- The next-tile tint and dim show the next waypoint.
- After a fall the car returns on the last waypoint passed (the start when none), facing along the road, and nothing already counted is lost.
- `checkRun` accepts a run that passes every waypoint in order, and refuses one that misses any.
- In a live race another racer's place is counted by the waypoints it has passed, so a long shortcut never adds or takes a lap.
- A track with every waypoint races exactly as today, step for step.

## Decided by the agent
- The message stays "Missed a tile".
- Nothing marks a shortcut during a race; the next-tile setting is how a player sees the next waypoint.
- Computer cars keep to the road, so they pass every tile.
- `RULES_VERSION` is unchanged: an older game asks for more than the server does, so its runs stay valid.
- Computer cars keep their own place on the road, so several removed tiles in a row never make them cut; a test holds it.
- Other racers' waypoints are worked out on each phone from their positions, checking the segment between two positions; a later line crossing resyncs. No new message.
- With no tile removed, live places are counted exactly as today.
- After a fall `state.next` is not moved back to the tile after the car.
- `state.next` starts at the first waypoint.
- `createRace` and `checkRun` treat start, finish and start/finish tiles as waypoints even with `skip`.

## Acceptance scenarios
- **Cut.** Given a track with a corner removed, when the car skips it over the grass and crosses the line, then the lap counts.
- **Missed.** Given a waypoint not passed, when the car crosses the line, then "Missed a tile" shows and no lap counts.
- **Tint.** Given a removed tile next in the road, then the tint is on the waypoint after it.
- **Fall.** Given a fall after a shortcut, then the car returns on the last waypoint passed.
- **Check.** Given a recorded run that used a shortcut, then `checkRun` accepts it with the layers and refuses it without.
- **Live.** Given another racer who skips more than half the track, then their lap count does not change until they cross the line.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
