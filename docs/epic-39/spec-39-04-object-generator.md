---
type: spec
status: Complete
epic: "39"
updated: 2026-12-31
---
# Spec 39-04: Generate obstacles lays the objects

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the obstacle generator
**Guarded:** no

## Outcome
Generate obstacles also sets mugs, bowls, plates and boxes around the track.

## Out of scope
New amounts, choosing which objects, and decoration that is not solid.

## Contract
Needs: [[spec-39-01-object-rules]] (types with `circles` or `box`, and `spotBar(track, "laps", spot)`). Stands without the art. Changes [[spec-33-03-obstacle-generator]]: same call, same seed rule, more kinds.

## Business rules
- Every object passes the may-it-lie-here function, and its whole shape keeps clear of the start area and jump ramps as spots do today.
- Two solid objects keep at least half a tile between their edges.
- Most objects stand off the road; no object is laid farther than 1.5 tiles from it.
- A computer car finishes every generated layout.
- An object that fits nowhere is left out; the call never loops without end.

## Decided by the agent
- Few, Some and Many add 2, 4 and 6 solid objects on top of today's spills and cereal; the pitcher counts among them.
- Kinds are drawn evenly, then a box's direction.
- The same seed gives another layout than before this spec.
- Honey, milk and cereal keep their counts and rules; the solids are laid first, so the 40 limit does not lose them.
- A solid's middle is at most 1.5 tiles from a road's middle; over 200 seeds more than half of the solids have no part on a road.
- The pitcher's middle is never on a road, and the start and ramp clearance of [[spec-33-03-obstacle-generator]] applies to every shape.
- No solid's shape overlaps a spill or a cereal heap.
- One solid in four may stand partly on the road; the others keep off it while there is room.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Where do they go? | Mostly around the track, not on it |

## Acceptance scenarios
- **Laid.** Given a lap track, when Many is generated, then it holds solid objects, all allowed by the placement rule.
- **Spacing.** Given 200 seeds, then no two solid objects are closer than half a tile.
- **Computer car.** Given every built-in loop with generated layouts over 25 seeds, when a computer car on Hard races, then it finishes.

## Definition of done
- [x] Each scenario passes as a test
- ~~Written first~~: struck, some of these tests were written after the code
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
