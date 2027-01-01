---
type: spec
status: Complete
epic: "39"
updated: 2027-01-01
---
# Spec 39-08: the flat cereal box in the builder and the race

**Status:** Complete — 2027-01-01
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: placing the flat box and showing it
**Guarded:** no

## Outcome
A player places a flat cereal box on the Obstacles screen, turns it, and sees it and its spill in the race and in track pictures.

## Out of scope
Generate obstacles, and placing the spill apart from its box.

## Contract
Needs: [[spec-39-06-flat-box-rules]] (types, `spotBar`, the loops) and [[spec-39-07-flat-box-art]] (file names and view boxes).
- One new button on the Obstacles screen, named **Flat box**, after **Box**.
- `thingFile` returns `object-<type>` for the box, as for the other objects; its loops use the loop art.

## Business rules
- A tap on a free place puts a flat box, open to the first of up, right, down and left that may lie there; when none may, it says why `up` may not. A tap on the box turns it to the next of right, down and left that may lie there; after left it is removed.
- A refused place says "A flat box goes beside the road, not in the middle" or "Nothing on the start or finish".
- A piece edit that puts road under the box, or a start under it or its spill, removes it in the same step and says so.
- Every button is at least 44 pixels and on screen at 568 by 320.

## Decided by the agent
- A tap or drag inside the box takes it; a tap on the spill alone does not.
- The button's picture is the box's drawing, without the spill.
- A drag keeps the direction.
- Track pictures widen their crop to the spill too.
- The ninth button is a fifth row of the palette, if 568 by 320 holds it at 44 pixels; else the palette gets a third column.
- Other spots may be placed by hand on the spill.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 39 |
| 2 | How big is the flat box? | True size, 8 by 11 in: 1.45 by 2 tiles |
| 3 | What does the spilled cereal do? | Single pieces a racer can push |

## Acceptance scenarios
- **Place.** Given Flat box picked, when a free place is tapped, then the box and its spill are there and in the race.
- **Turn.** Given a flat box in open ground, when tapped four times, then it opens right, down and left, and then is gone.
- **Refused.** Given Flat box picked, when the road is tapped, then nothing is placed and the line says why.
- **Picture.** Given a flat box at the track's edge, when its picture is made, then the spill is in it.
- **Small phone.** Given 568 by 320, when the Obstacles screen is open, then all buttons are on screen.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
