---
type: spec
status: Specified
epic: "39"
updated: 2026-12-31
---
# Spec 39-03: objects in the builder and the race

**Status:** Specified — 2026-12-31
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

## Acceptance scenarios
- **Place.** Given each new button, when a free place is tapped, then that object is there and in the race.
- **Turn.** Given a box across, when tapped, then it is down; tapped again, it is gone.
- **Refused.** Given a plate picked, when the road is tapped, then nothing is placed and the line says why.
- **Small phone.** Given 568 by 320, when the Obstacles screen is open, then all buttons are on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says what changed
- [ ] `make check` passes
