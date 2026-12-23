---
type: spec
status: Built
epic: "22"
updated: 2026-12-23
---
# Spec 22-02: race rules

**Status:** Built — the iPhone browser run is CI's (2026-12-23)
**Epic:** [[epic-22]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the race, driving, run check, computer cars and live-race rules over pieces larger than one cell

## Outcome
A wide track can be raced by the rules: the road is as wide as drawn, laps count, falls come back and computer cars follow it.

## Out of scope
Drawing and screens ([[spec-22-04-drawing]]); the server ([[spec-22-03-server]]).

## Contract
Needs: [[spec-22-01-piece-format]] gives `footprint`, `borders`, `centre`, `ports`, `checkTrack`'s `links` and waypoints on the new types.
Provides: `onRoad`, `createRace`, `startPose`, `respawnPose`, `nextTile`, `checkRun`, `createOpponents` and `createRemotes` with the same names and arguments as today, working on any track that passes the check.

## Business rules
- On the road means between the two borders. The five old types drive exactly as today.
- A piece is passed when the car is anywhere in its footprint.
- The race direction of a piece comes from its `links`, never from the difference of two tiles' positions.
- A fallen car comes back halfway along the last waypoint's `centre`, facing the race direction; old pieces come back exactly where they do today.
- Computer cars follow `centre` and slow for `wideCurve`, `outerTurn` and `innerTurn` as for a curve.
- `RULES_VERSION` stays: no existing track drives differently.

## Decided by the agent
- Computer cars use the middle of the road; no racing line across the wide part.
- No extra speed or grip on wide pieces.
- `respawnPose` and `createRemotes` work out direction by matching the ports of neighbouring pieces in `path`; no signature changes.
- `opponents.js` keeps `flip` when it copies tiles.
- `onRoad`, `checkRun` and `createRemotes` map every footprint cell to its piece, not only the top-left.
- The cell map and border shapes are computed once per track, not on every game step.
- Computer cars' line on the five old types is unchanged; new pieces' `centre` is cut into points about 0.1 cells apart, so look-ahead and braking distances stay the same.
- "Refuses it with a piece cut out" means refusing a run that bypasses a waypoint piece.
- `nextTile` returns the path's piece itself, so [[spec-22-04-drawing]] can call `footprint` on it.

## Acceptance scenarios
- **Wide is road.** Given a wide straight, when a car is 0.7 cells from its middle line, then it drives at road speed; at 0.8, at off-road speed.
- **Lap.** Given a lap through every new type, when driven through, then the lap counts, and a run that skips a wide waypoint does not.
- **Run check.** Given a recorded run of that lap, then `checkRun` accepts it, and refuses it with a piece cut out.
- **Fall.** Given a fall after a wide turn, then the car comes back on its road facing onwards.
- **Computer cars.** Given that lap, then each level finishes without falling.
- **Unchanged.** Given today's recorded-controls tests, then the times are the same.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
