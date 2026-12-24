---
type: spec
status: Specified
epic: "27"
updated: 2026-12-24
---
# Spec 27-04: surfaces and objects on screen

**Status:** Specified — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: drawing the items in `src/render/` and in track pictures
**Guarded:** no

## Outcome
Players see honey, milk, juice, crumbs, cereal and cups on the road, in the race and in every picture of a track.

## Out of scope
Sound, splashes and tyre tracks through a spill.

## Contract
Needs: `item` from [[spec-27-01-surface-format]] and `objects()` from [[spec-27-03-objects]].
Provides: the race scene, the builder's grid and the track pictures (cards, board, lobby) draw a track's items.

## Business rules
- A surface is drawn over the road and under the cars, inside the road's borders.
- Honey, milk, juice and crumbs are told apart by shape as well as colour.

## Decided by the agent
- Drawn in code, with no image files. Honey amber and glossy, milk white, juice orange with drops, crumbs brown dots, cereal small rings, the cup an orange circle with a rim and a straw seen from above.
- The race keeps the frame rate of today with an item on every piece of the largest built-in track.

## Acceptance scenarios
- **Race.** Given a saved track with each item, when raced, then each is drawn on its piece.
- **Moved.** Given a hit cereal loop, then it is drawn where it came to rest.
- **Picture.** Given the track picker, then a surfaced track's card shows its items.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
