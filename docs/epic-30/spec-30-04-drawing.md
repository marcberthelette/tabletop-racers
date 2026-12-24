---
type: spec
status: Specified
epic: "30"
updated: 2026-12-24
---
# Spec 30-04: drawing

**Status:** Specified — 2026-12-24
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** art drawn in code
**Guarded:** no

## Outcome
The open table, its cereal edges, the spills as puddles and the blinking boost are seen in the race and in track pictures.

## Out of scope
Screens and controls ([[spec-30-05-builder]]). Image files: everything is drawn in code, as today.

## Contract
Needs: `open` and `spots` from [[spec-30-01-format]], `objects()` from [[spec-30-02-driving]], `current(n)` from [[spec-30-03-random-boosts]].
Provides: drawing in the race, in every track picture and on the builder's grid, from the track alone.

## Business rules
- What is drawn is what acts: a spill's outline is its circles.
- Spills lie over the road and table, under tyre marks and cars; nothing is drawn past the table's edge.
- An open table still shows the start/finish line and the next-tile mark.
- Drawing keeps 60 frames a second: still things are drawn once.

## Decided by the agent
- On an open table no dark road pieces are drawn, only the oak top, the chequered line and the cereal.
- A track picture shows an open course as two rows of small dots.
- Spills keep today's colours and patterns, with an irregular outline.
- The flat decoration (crumbs, spoon, juice glasses) is left off tracks with spots or an open table, so it is not taken for an item.
- The boost is the two yellow arrows, small; it blinks every 10 steps, and with reduced motion fades instead.

## Answered by the owner
- Tiles stay the same and look different on an open table.
- Milk and honey look like spills over the table and part of the track.

## Acceptance scenarios
- **Open.** Given an open track, when it is raced, then no road pieces show and cereal lines the course.
- **Spill.** Given a honey spot beside the road, then it is drawn over table and road.
- **Picture.** Given a track with spots, then its card shows them.
- **Blink.** Given a boost in its last 1.5 s, then it blinks.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` describes it
- [ ] `make check` passes
