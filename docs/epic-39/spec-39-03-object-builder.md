---
type: spec
status: Complete
epic: "39"
updated: 2026-12-31
---
# Spec 39-03: objects in the builder and the race

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: placing the objects and showing them
**Guarded:** no

## Outcome
A player places mugs, bowls, plates and cereal boxes on the Obstacles screen and sees them in the race and in track pictures.

## Out of scope
Generate obstacles, and sizing an object larger or smaller.

## Contract
Needs: [[spec-39-01-object-rules]] (types, the may-it-lie-here function) and [[spec-39-02-object-art]] (file names and view boxes).
- A mug, bowl, plate or box in `createObjects().objects()` carries its `type`; `thingFile` returns `object-<type>` for it.
- Four new buttons on the Obstacles screen, named **Mug**, **Bowl**, **Plate** and **Box**, after today's four.

## Business rules
- A tap, drag and Undo work as for today's kinds. A tap on a box turns it from across to down, and a second removes it; a tap on a mug, bowl or plate removes it.
- A refused place says why: "<Object> goes beside the road, not in the middle" or "Nothing on the start or finish".
- A piece edit that puts road or a start under an object removes it in the same step and says so.
- Every button is at least 44 pixels and on screen at 568 by 320.
- Objects are drawn in the race, every track picture and the builder, above the road and below the cars.

## Decided by the agent
- Eight buttons in two columns of four, with no paging.
- Turning a box that would then break a placement rule removes it instead, as the last tap does.
- Objects draw above the spills.
- A tap or drag anywhere inside an object's shape takes it, not only within half a tile of its point.
- The builder's refusals and piece edits use `spotBar`; the refusal names are A mug, A bowl, A plate, A box and A pitcher; honey and milk are still allowed on the start.
- The removal message becomes "Something in the way was removed".
- Track pictures widen their crop to an object's shape; a picture cuts an overhang at its edge, the race and builder draw it whole.
- A button's picture is the object's drawing cropped to its shape, a box's included.

## Acceptance scenarios
- **Place.** Given each new button, when a free place is tapped, then that object is there and in the race.
- **Turn.** Given a box across, when tapped, then it is down; tapped again, it is gone.
- **Refused.** Given a plate picked, when the road is tapped, then nothing is placed and the line says why.
- **Small phone.** Given 568 by 320, when the Obstacles screen is open, then all buttons are on screen.

## Definition of done
- [x] Each scenario passes as a test
- ~~Written first~~: struck, some of these tests were written after the code
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
