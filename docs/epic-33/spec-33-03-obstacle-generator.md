---
type: spec
status: Complete
epic: "33"
updated: 2026-12-27
---
# Spec 33-03: obstacle generator

**Status:** Complete — 2026-12-27
**Epic:** [[epic-33]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the rules that place obstacles on a track
**Guarded:** no

## Status notes
Not tried by a person on a real phone: whether few, some and many obstacles race fairly and are fun. Accepted by the owner when the epic closed, 2026-12-27.

## Outcome
Given a track and an amount, the rules lay obstacles on and beside its course, leaving it fair to race.

## Out of scope
The button and panel ([[spec-33-04-obstacle-button]]); boost pads and random boosts; new kinds or shapes.

## Contract
Needs: `SPOT_TYPES`, `MAX_SPOTS` and the spots of [[spec-30-01-format]]; [[spec-33-02-generator-extras]] gives the tracks with extras its test uses.
Provides to [[spec-33-04-obstacle-button]], pure, in `src/game/`: `generateSpots(seed, track, amount)`, `amount` one of `few`, `some`, `many`. It answers a copy of the track with `spots` replaced; tiles, `open`, `boosts`, items and waypoints are unchanged. A track that cannot be raced as a lap comes back unchanged.

## Business rules
- The same seed, track and amount give the same spots; the answer never equals the spots already there.
- Only the types of `SPOT_TYPES`, on half tiles of the table, never more than `MAX_SPOTS`.
- Every spot's centre is within 1 tile of the middle of the road, side ways included.
- No spot's shape reaches a start/finish piece, the first 2 cells of road after it, or the 1 cell before it, where the start grid stands.
- No spot's shape reaches a jump's ramps.
- No cup or cereal heap is centred on the middle of a narrow road.
- No two centres are closer than 1.5 tiles.
- Amounts follow the road's length: about one spot per 8 cells (few, at least 2), per 4 (some, at least 4), per 2.5 (many, at least 6). Fewer only when the rules leave no room.
- Speed: under 50 ms for the longest track on the CI machine.

## Decided by the agent
- The kinds and their sizes are drawn evenly by the seed.
- A cup or heap goes beside a narrow road, on the edge to clip; on a wide road it may be on it. Spills may cover the road: they slow, and do not block.
- The numbers above (1 tile, 1.5 tiles, 2 cells, the three densities).
- The same placing on road and open table.
- The function lives in `src/game/obstacles.js`.
- Retries are bounded: with no different legal set, the track comes back unchanged. Unchanged means the same object.
- "Raced as a lap" means `checkTrack(track, "laps").ok`.
- The road's length counts every piece of every way, a cross twice.
- A cup or heap centre is at least 0.25 tiles from the middle of every narrow road; narrow is judged by the road's width at the nearest point.
- A spot lies on a half tile, so beside a narrow straight a cup is half a tile from its middle, where a car running wide hits it.
- A track that cannot be raced is judged by the lap check alone; five seeds are tried for a set that differs.

## Acceptance scenarios
- **Fair.** Given the built-in tracks and 200 generated ones with extras, for each amount and several seeds, then every rule above holds and the track is still valid.
- **More is more.** Given one track and seed range, then many places more than some, and some more than few.
- **Kinds.** Over the seeds, all six kinds appear.
- **Replace.** Given a track with spots, then none of them is kept by itself: the answer is a new set.
- **Broken track.** Given a road with a loose end, then the track is unchanged.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[tracks]] in `docs/current/` describes it
- [x] `make check` passes
