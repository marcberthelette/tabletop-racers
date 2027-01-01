---
type: spec
status: Complete
epic: "39"
updated: 2027-01-01
---
# Spec 39-06: the flat cereal box, the rules

**Status:** Complete — 2027-01-01
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the game rules for a cereal box lying flat with its cereal spilled
**Guarded:** no

## Outcome
A track can hold a cereal box lying flat: the box stops a car, and the cereal spilled from its open end is pushed by the cars.

## Out of scope
Its drawing, the builder's button, Generate obstacles, and cereal that collides with the box or with other solid things.

## Contract
Provides: [[spec-39-07-flat-box-art]], [[spec-39-08-flat-box-builder]] and [[spec-39-09-flat-box-generator]] build on this. Needs: [[spec-39-01-object-rules]].

| Type | Kind | Box in tiles | Open end |
| --- | --- | --- | --- |
| `flatbox-up` | `flatbox` | 1.45 wide, 2 deep | smaller y |
| `flatbox-right` | `flatbox` | 2 wide, 1.45 deep | larger x |
| `flatbox-down` | `flatbox` | 1.45 wide, 2 deep | larger y |
| `flatbox-left` | `flatbox` | 2 wide, 1.45 deep | smaller x |

- The four types are appended to `SPOT_TYPES` in this order, after `box-down`. A spot stays `{ type, x, y }`, its point the middle of the box. **Additive**, as in [[spec-39-01-object-rules]].
- `flatbox` is one of `OBJECT_KINDS`.
- The spill is 10 loops of cereal, part of the spot. For `flatbox-up`, as `[dx, dy]` from the spot: `[-0.18,-1.12] [0.12,-1.15] [-0.34,-1.3] [0.02,-1.33] [0.31,-1.29] [-0.16,-1.48] [0.18,-1.5] [0.47,-1.45] [-0.42,-1.56] [0.03,-1.67]`. The other three turn these by quarter turns.
- `createObjects().objects()` lists the box as one object with its `kind` and `type`, and each loop as `kind: "cereal"`, as a heap's.
- `spotBar(track, mode, spot)` answers as for the other objects for the box, and `"line"` also when a loop would lie on a start, finish or start/finish piece.
- `hello.surfaces` and `itemsLevel` get 6 for a track with any of the four types; 5 stays for the types of spec 39-01. Additive: an older phone is not offered such a track. `api/openapi.json` says so.

## Business rules
- The box is solid as the other objects of [[spec-39-01-object-rules]]: the same bounce, road, start and computer car rules.
- A spilled loop acts exactly as a loop of a heap today ([[spec-30-02-driving]]): the first car to hit it loses 8% of its speed, it slides and stops within a tile, and a restart puts it back.
- The spill may lie on the road.
- A loop that would start off the table is left out.
- The 40-spot limit counts a flat box as one.
- The server is updated before the game is published.

## Decided by the agent
- 10 loops, as a large heap; a car through the whole spill can lose more than half its speed.
- Loops pass over the box and other solid things, as a heap's do today.
- The box opens to one of four sides; no other angle.
- Computer cars ignore the loops, as today, and ghosts touch nothing; in a live race each phone moves its own loops.
- `RULES_VERSION` does not change: no existing track drives differently.
- One exported function gives a flat box's loop positions, used by the race, `spotBar` and the generator.
- A loop that would lie on a start or finish piece (a link can put a box there) is left out.
- `generateSpots` leaves flat boxes out until [[spec-39-09-flat-box-generator]].
- `itemsLevel` checks for flat boxes (6) before the other objects (5).
- This spec is not released without [[spec-39-07-flat-box-art]].

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 39 |
| 2 | How big is the flat box? | True size, 8 by 11 in: 1.45 by 2 tiles |
| 3 | What does the spilled cereal do? | Single pieces a racer can push |

## Acceptance scenarios
- **Solid.** Given each of the four types, when a car drives into the box, then it bounces off at its edge.
- **Spill.** Given a flat box, when a car drives through the loops, then each hit loop slides and the car slows; after a restart they are back.
- **Turned.** Given each type, when laid, then its 10 loops lie beyond its open end.
- **Refused.** Given a box whose loops reach a start piece, then `spotBar` answers `line`.
- **Format.** Given a track with each new type, when written and read, then it is the same track with the same ID; a string written before reads as before.
- **Computer car.** Given each type partly on the road of each built-in loop, when a computer car on Hard races, then it finishes.
- **Old phone.** Given a lobby member on level 5, when the track has a flat box, then the track is refused.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
