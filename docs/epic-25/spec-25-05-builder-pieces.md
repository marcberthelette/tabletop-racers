---
type: spec
status: Specified
epic: "25"
updated: 2026-12-23
---
# Spec 25-05: builder pieces

**Status:** Specified — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** later: changes the shipped builder
**Deliverable:** the frontend palette: add the wide start/finish, remove the start and finish pieces
**Guarded:** no

## Outcome
A player places a wide start/finish from the palette. The A to B start and finish pieces are no longer offered.

## Out of scope
Removing A to B from the code, saved tracks or best times; it stays switched off as today.

## Contract
Needs: [[spec-25-01-wide-start-format]], [[spec-25-02-wide-start-race]] for the test drive and [[spec-25-04-wide-start-drawing]].
Provides: the piece in the palette, which [[spec-25-07-generate-options]] relies on for editing.

## Business rules
- The palette holds nine pieces: straight, curve, start/finish, wide road, wide bend, wide start/finish, widening, outer turn, inner turn.
- The wide start/finish turns, moves and is removed like any piece; it cannot be flipped and says "This piece looks the same flipped".
- A track already holding a start or finish piece keeps it: it is shown, and can be moved or removed, but no new one can be taken from the palette.
- Everything stays on screen at 568 by 320, cells no smaller than 28 pixels, buttons at least 44.

## Decided by the agent
- The label is "Wide start/finish".
- Two palette columns as today, with one place left empty.
- The wide start/finish sits beside the narrow one; the empty place is last.
- An old start or finish piece still turns on a tap; a test seeds one in an unfinished saved lap and turns, moves and removes it.
- `toggleWaypoint` uses `isStartFinish`. Tests that expect the old palette are updated.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | (Added during design) Remove the A to B start and finish? | Yes; read as the two pieces in the builder, nothing saved is deleted |

## Acceptance scenarios
- **Build.** Given an empty grid, when a lap is made with the wide start/finish, then Race is enabled, Save keeps it and Share gives a `T3` link.
- **Gone.** Given the builder, then the palette has no start or finish piece.
- **Small phone.** Given 568 by 320, then palette, grid and side buttons are all on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[builder]] in `docs/current/` describes it
- [ ] `make check` passes
