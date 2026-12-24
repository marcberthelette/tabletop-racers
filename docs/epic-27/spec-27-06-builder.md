---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-06: placing items in the builder

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the builder's surfaces mode
**Guarded:** no

## Outcome
A player opens one of their tracks, puts honey or a cup on its pieces, and saves it as a track with its own times.

## Out of scope
Painting single cells, items in Generate, and items on built-in tracks themselves.

## Contract
Needs: [[spec-27-01-surface-format]], [[spec-27-04-drawing]] and [[spec-27-05-keep-and-share]].
Provides: none.
- Needs also: [[spec-26-01-undo-redo]]. [[spec-27-04-drawing]] gives the item drawing for grid cells and palette buttons.

## Business rules
- The start/finish refuses an item and says why.
- Removing or replacing a piece removes its item.
- An item change is an edit not yet saved (`sameEdit`).
- Race (the test drive) includes the items.

## Decided by the agent
- A third mode button beside Flip and waypoints, offered when the track can be raced. In it the palette shows Honey, Milk, Juice, Crumbs, Cereal and Cup.
- Pick one and tap a piece to put it there; tap the same again to take it off. The cup goes left, right, then off.
- Saving changed items on a saved track offers the usual Replace or Save as new track.
- Undo and redo ([[spec-26-01-undo-redo]]) include item changes.
- `sameTiles` and `sameEdit` count items; a published track with changed items offers only Save as new track, and an item change never reaches the published waypoints.
- Only waypoints (`waypointsOf`) are sent for a published track.
- Start and finish pieces refuse items too; a different item replaces the one there.
- Surfaces mode excludes Flip and Waypoints, ends on Generate, New track, Open or an unraceable track, hides the road pieces and allows no dragging or turning; step by step hides it.

## Acceptance scenarios
- **Place.** Given a valid saved track in surfaces mode, when Honey is picked and a straight tapped, then honey shows on it.
- **Cup.** Given Cup, when one piece is tapped three times, then left, right, clean.
- **Save new.** Given a saved track with a best, when honey is added and saved as a new track, then both tracks are listed and only the old one has the best.
- **Small phone.** Given 568 by 320, then every item button is at least 44 pixels and on screen.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
