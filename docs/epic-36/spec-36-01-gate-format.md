---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-01: gates on a track

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped (replaces waypoints)
**Deliverable:** rules: the gate format and geometry in `src/game/`
**Guarded:** yes: architecture (`src/game/` runs on the server)
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: big

## Outcome
A track says where its checkpoint gates are. A track that says nothing has gates anyway, so every track kept or published today has them.

## Out of scope
Counting gates in a race ([[spec-36-02-gate-race]]) and any screen.

## Contract
Pure, in `src/game/`. A **place** is an index into the race order (`waysOf(check).flat()`: the main way, then each side way). The gate at place `p` stands on the seam by which that place is entered.
- A tile may have `gate: true`: a gate at its entry; on a cross, at the entry of its first pass. A cross may also have `gateAgain: true`: a gate at the entry of its second pass. `writeTrack` and `readTrack` keep both, `gateAgain` on a cross only.
- `gatesOf(track, mode)`: the places with a gate, ascending: the flagged ones, or the default set when those leave a route with no gate; null when `checkTrack` refuses the track.
- `everyRouteGated(track, mode, places)`: whether those places leave no route without a gate, for the reader, the writer and the builder.
- `gateLine(track, mode, place)`: `{ x, y, dx, dy, half }`: the middle of the seam, the race direction across it, and half the gate's width (the road's half width there plus `GATE_MARGIN`, 0.12 tile: 0.37 on narrow road, 0.87 on wide). Null for a place that can have no gate or a track that cannot be raced.
- `crossesGate(line, from, to, slack = 0)`: whether the straight segment `from`-`to` crosses the gate forwards: from behind the line to on it or past it, at most `half + slack` from its middle. All in tiles; `dx`, `dy` is a unit vector.
- Layers: a new section `G1`, written right after `W1` and before `S1`: bit `i` (from 0, six to a character, as `W1`) is 1 for a gate at place `i + 1`; trailing zero characters are cut. It is written only when the set differs from the default.
- `W1` is still read, and has no effect on gates.
- `joinLayers(layers, id)` keeps the `G1` as well as the `W1`, before the id's surfaces, so gates and surfaces read together, on the server and in a lobby too.
- `routeOf(layers)`: the `G1` section alone, or `""`; its callers use it in place of `waypointsOf`.
- `onlyRemovesGates(track, mode, before, after)`: true when the gates of `after` are a subset of those of `before` (an absent `G1` meaning the default) and the surfaces are the same. False when `before` has a `G1` and `after` has a `W1` and no `G1`: that is an older game, which knows no gates.
- The waypoint code (`skip`, `isWaypoint`, `nextWaypoint`, `previousWaypoint`, `waypointsOf`, `onlyRemoves`, `toggleWaypoint`, writing `W1`) stays as it is until its last caller is replaced: [[spec-36-07-gate-builder]] deletes it.
- `MAX_LAYERS` grows by the longest `G1` (as long as the longest `W1`) and its dot.

Compatibility: additive to the layers string. A game without this spec reads a `G1` string as `newer`.

Needs: nothing. Provides to every other spec of [[epic-36]].

## Business rules
- The default set: on a main way of `n` pieces, the entries of places 4, 8, 12 and so on up to `n - 3`; when that is none, place `floor(n / 2)`.
- On a split road, by default each way has at least one gate: a side way of `m` pieces gets one at its piece `floor(m / 2)`; the main way between split and join gets one at place `split + 1 + floor(k / 2)`, for the `k` pieces between them, when the spacing put none there.
- Every route round a lap, or from A to B, passes at least one gate: one outside every split, or a split with one on both its ways. A `G1` that leaves a route with none is `bad`.
- No gate stands right before the finish line: never at place 0, nor at the entry of an A to B track's finish piece, except on a two-piece A to B track, which has no other seam. Such a bit is `bad`.
- Gates are not part of a track's identity: its code and id do not change, and `readTrackId` refuses an id that holds a `G1`.
- One set of gates has one spelling: a `G1` equal to the default, with a trailing `A`, or with a bit past the track's end is `bad`.
- The default rule, `GATE_MARGIN` and the spacing of 4 never change once shipped: phones and server must agree on every track already kept.

## Decided by the agent
- The spacing is a constant in the code, not a setting: changing it would move the gates of every track kept today.
- A gate is stored as a flag on the piece it leads into, so it moves with that piece in the builder.
- When edits leave the flagged gates short of a gate on every route, the track falls back to the default set and no `G1` is written.
- A flag at a place that may have no gate is ignored.
- The first pass of a cross is the lower of its two places, side ways included.
- A gate may stand on any other seam, jumps, crosses and junctions included; the seam where a side way enters its join has none.
- The gate at a join's place is on the main way's arm and belongs to the main way of that split (places `split + 1` to `join`), so a car on the side way does not need it. "There" in the default rule means those places.
- `onlyRemovesGates` compares an empty `after` as the default set.
- Until the waypoint code is deleted, `readLayers` still sets `skip` from `W1` with today's checks and `writeLayers` still writes it.
- Once the waypoint code is gone, a `W1` needs only valid characters and no trailing `A`; its positions are not checked.
- The posts stand 0.07 tile outside the road's raised edge.
- `readLayers` sets `gate` and `gateAgain` from the text alone, clearing any the tiles had.
- `n` counts places, so a cross passed twice counts twice; "when that is none" looks at the spacing alone, before the split's gates are added.
- `crossesGate` needs `from` strictly behind the line, so a car that stops on it counts once.
- `onlyRemovesGates` is false when either string does not read.
- A string with both a `W1` and a `G1` is valid and the `G1` alone decides the gates.
- `crossesGate` measures the distance from the middle where the segment meets the line.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 3 | What must a car do? | Every gate in order, any route between; a gate is as wide as the road |
| 4 | Do gates fully replace tile waypoints? | Yes; a gate about every 4 pieces by default, old choices dropped |
| 9 | A cross is passed twice: which entry has the gate? | A second mark for the second pass (design review) |
| 10 | May an older game's removed tiles take away a published track's own gates? | No, refused (design review) |
| 11 | May a gate stand right before the finish line? | No, on A to B tracks as on laps (design review) |
| 12 | May gates be removed until a route has none? | No (design review) |

## Acceptance scenarios
- **Default.** Given Short loop, when its gates are asked for, then they stand every 4 pieces, none within 2 places of the line, and its code and layers are unchanged.
- **Small.** Given a lap of 6 pieces, then it has one gate, at place 3.
- **Round trip.** Given two custom gates, when written and read onto the same layout, then the same two seams have gates.
- **Old waypoints.** Given `W1` alone, when read, then the track has the default gates.
- **One spelling.** Given a `G1` equal to the default, or one that leaves a route with no gate, then it is `bad`.
- **Only removes.** Given the default set, when a subset is compared, then true; with any added seam, false.
- **Older game.** Given `G1` gates, when compared with a `W1` alone, then false.
- **Cross.** Given a gate on the second pass of a cross only, when written and read, then only that entry has it.
- **With surfaces.** Given a Large table track with a boost pad, spots and custom gates, when its layers and id are joined and read, then all of them are there.
- **Free way.** Given a split with every gate of the track on one of its ways, then the `G1` is `bad`.
- **Split road.** Given a junction track with default gates, then each way has a gate.
- **Crossing.** Given a gate line, then a segment through it forwards crosses, one backwards or outside a post does not.
- **A to B.** Given an A to B track, then no gate stands at its finish piece; on one of two pieces the only seam has it.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
