---
type: spec
status: Built
epic: "30"
updated: 2026-12-25
---
# Spec 30-02: driving on the open table and through placed items

**Status:** Built — 2026-12-25, `make check` is still owed by CI
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** rules: driving, cereal, cups and computer cars
**Guarded:** no

## Outcome
On an open table the whole top drives the same and two lines of cereal mark the course. Spills, crumbs, cereal heaps and cups act wherever they lie, on the road or off it.

## Out of scope
Random boosts ([[spec-30-03-random-boosts]]), drawing and screens.

## Contract
Needs: `open` and `spots` from [[spec-30-01-format]].
Provides:
- Needs also `SPOT_TYPES` (`kind`, `circles`) from [[spec-30-01-format]].
- `createDrive`, `createRace` and the computer's cars read them with no new argument. `surfaceUnder(track, x, y)` answers the spill kinds at a point from the spots' circles.
- `createObjects(track, mode, size)` also places the cups and heaps of the spots and, on an open table, the border loops; `objects()` keeps its shape `[{ kind: "cup" | "cereal", x, y }]` for [[spec-30-04-drawing]].
- Removes the piece-bound spills, cereal and cups of [[spec-27-02-surface-driving]] and [[spec-27-03-objects]].

## Business rules
- On an open table, road and off-road have the road's grip and top speed. Falling off the table is unchanged.
- Waypoints are unchanged: each must still be passed, in order.
- A spill acts while the car's middle is inside its shape. Where several meet, or one meets off-road, the lowest top speed and the lowest grip hold.
- No item raises a top speed.
- A restart and a new race put every loop back; a knocked loop stays where it stops until then. In a live race each phone moves its own.
- One step with 4 cars and every border loop of a 96-piece track takes under 1 ms on the test machine, so 60 steps a second holds on a phone.
- The track stays valid; it does nothing and is not drawn (a cup or heap centred on the start/finish, start or finish piece).

## Decided by the agent
- Spill numbers are today's: honey 55% speed braking at 4 tiles/s², milk and juice 35% grip, crumbs 80% speed.
- Border loops lie along both borders of every piece, one each 0.25 tiles, with cereal's present effect: 8% of speed, once a loop. Only loops near a car are checked.
- Players cannot edit border loops.
- Computer cars steer round a cup on their line, not round spills or heaps.
- `surfaceUnder` answers an array of spill kinds, empty for none, never `cereal` or `cup`.
- Where spills and off-road meet, the braking is off-road's when 40% is the limit, else honey's 4 tiles/s².
- Heap loops sit at fixed places inside the spot's circles; border loops are not doubled where two pieces join.
- A cup is on a computer car's line when the line passes within the cup's radius plus half the car's width; it steers to the nearer free side, and a Hard car must still finish.
- Boost pads act on the piece's lane only, on an open table too.
- `roadPoint` stays exported from `objects.js` while the drawing imports it.
- The tests of the piece-bound items are replaced by spot tests.
- `objects()` leaves out a cup or heap centred on a start/finish, start or finish piece, its edge included; one shared predicate says so.
- The shared predicate is `onLine(track, mode, x, y)`, exported by `src/game/objects.js`.

## Answered by the owner
- Waypoints remain the same.
- The cereal edge is automatic, gets knocked away and slows a little; knocking away the whole path is fine.

## Acceptance scenarios
- **Open table.** Given an open track, when a car drives off the road, then its top speed is the road's.
- **Classic track.** Given a track that is not open, then off-road is still 40%.
- **Spill off the road.** Given a honey spot half over the road, when the car's middle is inside it on either side of the edge, then its top speed is at most 55%; beside it, unchanged.
- **Border.** Given an open track, when a car crosses the course's edge, then a loop slides away and the car loses 8% of its speed.
- **Shortcut.** Given an open track, when a car misses a waypoint, then "Missed a tile" shows as today.
- **Cup off the road.** Given a cup spot off the road, when a car hits it, then it bounces.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [ ] `make check` passes
