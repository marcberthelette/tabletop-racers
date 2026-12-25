---
type: spec
status: Complete
epic: "30"
updated: 2026-12-25
---
# Spec 30-04: drawing

**Status:** Complete — 2026-12-25
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** art drawn in code, with the wiring that makes random boosts run
**Guarded:** no

## Outcome
The open table, its cereal edges, the spills as puddles and the blinking boost are seen in the race and in track pictures.

## Out of scope
Screens and controls ([[spec-30-05-builder]]). Image files: everything is drawn in code, as today.

## Contract
Needs: `open` and `spots` from [[spec-30-01-format]], `objects()` from [[spec-30-02-driving]], `current(n)` from [[spec-30-03-random-boosts]].
Needs also `SPOT_TYPES` from [[spec-30-01-format]].
Provides: drawing in the race, in every track picture and on the builder's grid, from the track alone (the random boost apart); one SVG function for a single spot, `spotSvg(type)` in `src/render/items.js`, for [[spec-30-05-builder]].
This spec also wires `createPickups` of [[spec-30-03-random-boosts]] into `src/main.js` (solo, computer, test drive, live) with the track's id: created at each race start, stepped and reset with `createObjects`.

## Business rules
- What is drawn is what acts: a spill's outline is its circles.
- Spills lie over the road and table, under tyre marks and cars; nothing is drawn past the table's edge.
- A cup or heap centred on the start/finish, start or finish piece is not drawn.
- An open table still shows the start/finish line and the next-tile mark.
- Drawing keeps 60 frames a second: still things are drawn once.
- The builder's grid keeps the road pieces on an open table, shows the spills and leaves out the border cereal.
- A track picture's crop widens to include every spot on the table.
- Random boosts run in every race and in the builder's test drive.

## Decided by the agent
- On an open table no dark road pieces are drawn, only the oak top, the chequered line and the cereal.
- A track picture shows an open course as two rows of small dots.
- Spills keep today's colours and patterns, with an irregular outline.
- The flat decoration (crumbs, spoon, juice glasses) is left off tracks with spots or an open table, so it is not taken for an item.
- The boost is the two yellow arrows, small; it blinks every 10 steps, and with reduced motion fades instead.
- Each spill is drawn as one shape, so overlapping circles show no darker patch; overlapping spills are drawn in saved order, clipped at the table's edge.
- The start/finish line stays visible above spills.
- Random boost arrows point the way of the race, worked out from the track, or from a `heading` added to `current(n)`.
- The boost is drawn above spills and below cars.
- All cereal loops share one drawing, and the picture SVG is kept compact.
- 60 frames a second is held by the existing checks and a phone trial.
- Heaps on the grid and in pictures come from `createObjects({ ...track, open: false }, …)`; the open course's dots come from `borders()`.
- `spotSvg(type)` answers a whole `<svg>` string cropped to the spot's circles; `shapeSvg` moves from `tiles.js` to `items.js`.
- `spotsSvg(track)` is one layer over the whole builder grid, mounted in `src/ui/builder.js`; [[spec-30-05-builder]] adds taps and drags.
- A spill's outline is exactly its circles. Cups and heaps placed as spots show on the grid and in pictures. Boost pad arrows draw above spills.
- A picture's widened crop stops at the table, and SVG clips need no shared ids.
- A test checks that the number of drawn objects stays fixed during a race.
- `spotsSvg(track)` also draws every spot on an unraceable track and takes no mode.

## Answered by the owner
- Tiles stay the same and look different on an open table.
- Milk and honey look like spills over the table and part of the track.

| # | Question | Answer |
| --- | --- | --- |
| 2 | Does the builder's grid hide road pieces on an open table? | No: keep the pieces, add spills, leave out border cereal |
| 3 | Spots farther out than the road, in track pictures? | Widen the crop to include every spot |
| 4 | Who makes random boosts run? | The drawing spec |

## Acceptance scenarios
- **Open.** Given an open track, when it is raced, then no road pieces show and cereal lines the course.
- **Spill.** Given a honey spot beside the road, then it is drawn over table and road.
- **Picture.** Given a track with spots, then its card shows them.
- **Blink.** Given a boost in its last 1.5 s, then it blinks.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [x] `make check` passes

## Verified live
- 2026-12-25, the owner: a trial on a real phone ran smoothly (60 frames a second), and the puddles and the blinking boost work.
