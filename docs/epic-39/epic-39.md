---
type: epic
status: In progress
epic: "39"
updated: 2026-12-31
---
# Epic 39: solid objects around the track

**Status:** In progress — 2026-12-31
**Epic review:** done 2026-12-31
**Kind:** Feature

## Goal
The table has real things on it, to scale with the cars, that stop a car: a cereal box, a plate, a bowl and a mug, mostly beside the track.

Scale: the car is 1.75 in and 0.32 tile long, so 1 tile is about 5.5 in. Later vehicles take their own real length on it (a compact Jeep about 1.25 in, a speedboat 2 to 2.2 in).

## Specs, in build order
1. [[spec-39-01-object-rules]]: the objects stop a car.
2. [[spec-39-02-object-art]]: their drawings.
3. [[spec-39-03-object-builder]]: place and see them.
4. [[spec-39-04-object-generator]]: Generate obstacles lays them.
5. [[spec-39-05-no-flat-decoration]]: the flat spoons and glasses go.
6. [[spec-39-06-flat-box-rules]]: a cereal box lying flat, its spilled cereal pushed by cars.
7. [[spec-39-07-flat-box-art]]: its drawings.
8. [[spec-39-08-flat-box-builder]]: place and see it.
9. [[spec-39-09-flat-box-generator]]: Generate obstacles lays it.

## Answered by the owner
The request: more solid obstacles such as a cereal box and dishes, mostly around the track.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Placed by players, or only automatic? | Both |
| 3 | The flat spoons and juice glasses? | Removed |
| 4 | At what size? | True scale from a 1.75 in car |
| 5 | A flat, open cereal box: which epic, and how big? | This one; 8 by 11 in |
| 6 | The cereal out of it? | Single pieces racers can push |

## Epic review
- One finding, a gap: the built-in tracks get no objects and lose their decoration. No new spec; the owner will have all of them redone (#548). [[spec-39-05-no-flat-decoration]] records it.

## Out of scope
Other vehicles, other worlds' objects, objects that move when hit, and spoons or forks as solid objects.
