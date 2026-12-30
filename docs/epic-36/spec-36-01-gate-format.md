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

## Outcome
A track says where its checkpoint gates are. A track that says nothing has gates anyway, so every track kept or published today has them.

## Out of scope
Counting gates in a race ([[spec-36-02-gate-race]]) and any screen.

## Contract
Pure, in `src/game/`. A **place** is an index into the race order (`waysOf(check).flat()`: the main way, then each side way). The gate at place `p` stands on the seam by which that place is entered.
- A tile may have `gate: true`: a gate at its entry. `writeTrack` and `readTrack` keep it. `skip` is no longer read or written.
- `gatesOf(track, mode)`: the places with a gate, ascending: the flagged ones, or the default set when no tile is flagged; null when `checkTrack` refuses the track.
- `gateLine(track, mode, place)`: `{ x, y, dx, dy, half }`: the middle of the seam, the race direction across it, and half the gate's width (the road's half width there plus `GATE_MARGIN`, 0.12 tile: 0.37 on narrow road, 0.87 on wide).
- `crossesGate(line, from, to, slack = 0)`: whether the straight segment `from`-`to` crosses the gate forwards, with `half` grown by `slack`.
- Layers: a new section `G1`, written last (after `P1`): bit `p` (six to a character, as `W1`) is 1 for a gate at place `p`; trailing zero characters are cut. It is written only when the set differs from the default.
- `W1` is still read: a well-formed one is accepted and ignored. It is never written.
- `routeOf(layers)`: the `G1` section alone, or `""`; it replaces `waypointsOf` for the part of a layers string that is not identity.
- `onlyRemoves(track, mode, before, after)`: true when the gates of `after` are a subset of those of `before` (an absent `G1` meaning the default) and the surfaces are the same.
- `MAX_LAYERS` grows by the longest `W1` and `G1` together.

Compatibility: additive to the layers string. A game without this spec reads a `G1` string as `newer`.

Needs: nothing. Provides to every other spec of [[epic-36]].

## Business rules
- The default set: on a main way of `n` pieces, the entries of places 4, 8, 12 and so on up to `n - 3`; when that is none, place `floor(n / 2)`.
- On a split road, by default each way has at least one gate: a side way of `m` pieces gets one at its piece `floor(m / 2)`; the main way between split and join gets one at its middle place when the spacing put none there.
- A track always has at least one gate on its main way: a `G1` that leaves none is `bad`.
- Gates are not part of a track's identity: its code and id do not change.
- One set of gates has one spelling: a `G1` equal to the default, with a trailing `A`, or with a bit past the track's end is `bad`.
- The default rule, `GATE_MARGIN` and the spacing of 4 never change once shipped: phones and server must agree on every track already kept.

## Decided by the agent
- The spacing is a constant in the code, not a setting: changing it would move the gates of every track kept today.
- A gate is stored as a flag on the piece it leads into, so it moves with that piece in the builder.
- When the last flagged tile is deleted the track falls back to the default set.
- A gate may stand on any seam, jumps, crosses and junctions included; the seam where a side way enters its join has none.
- The posts stand 0.07 tile outside the road's raised edge.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 3 | What must a car do? | Every gate in order, any route between; a gate is as wide as the road |
| 4 | Do gates fully replace tile waypoints? | Yes; a gate about every 4 pieces by default, old choices dropped |

## Acceptance scenarios
- **Default.** Given Short loop, when its gates are asked for, then they stand every 4 pieces, none within 2 places of the line, and its code and layers are unchanged.
- **Small.** Given a lap of 6 pieces, then it has one gate, at place 3.
- **Round trip.** Given two custom gates, when written and read onto the same layout, then the same two seams have gates.
- **Old waypoints.** Given `W1` alone, when read, then the track has the default gates.
- **One spelling.** Given a `G1` equal to the default, or one with no gate, then it is `bad`.
- **Only removes.** Given the default set, when a subset is compared, then true; with any added seam, false.
- **Split road.** Given a junction track with default gates, then each way has a gate.
- **Crossing.** Given a gate line, then a segment through it forwards crosses, one backwards or outside a post does not.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
