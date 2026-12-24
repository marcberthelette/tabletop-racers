---
type: spec
status: Specified
epic: "30"
updated: 2026-12-24
---
# Spec 30-05: the builder

**Status:** Specified — 2026-12-24
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the builder
**Guarded:** no

## Outcome
A player turns a track into an open table, turns on random boosts, and drops spills and objects anywhere on the table.

## Out of scope
Editing the border cereal. Placing boost pads: no longer offered.

## Contract
Needs: [[spec-30-01-format]] for `open`, `boosts`, `spots`; [[spec-30-04-drawing]] for the pictures; [[spec-30-02-driving]] for the test drive.
Provides: saved tracks holding them.

## Business rules
- Changing an option or a spot is an edit: Save, Undo, Redo and the new-track-or-replace choice treat it as surfaces do today.
- Spots never change the track check: a track that can be raced still can.
- A cup or heap cannot be centred in the start/finish, start or finish cell; a spill may spread over it.
- Boost pads already on a track stay, and can be removed, never added.

## Decided by the agent
- The droplet button offers Honey, Milk, Juice, Crumbs, Cereal and Cup. A tap on the grid drops the middle size at the nearest half tile; a tap on a spot changes it to the next size, then removes it, as turning changes a piece.
- A spot can be dragged, and dragged off the grid to remove it.
- "Open table" and "Random boosts" are two switches in the More panel.
- At 40 spots it says "No more room for spills".

## Answered by the owner
- Spills can be placed anywhere, off the road and touching it.
- Each kind has sizes and layouts changed by tapping.
- The builder only places the new kind.

## Acceptance scenarios
- **Place.** Given a raceable track, when Honey is picked and an empty spot of the table tapped, then a puddle appears there.
- **Cycle.** Given a puddle, when tapped, then it changes size; after the last it goes.
- **Switches.** Given More, when Open table is turned on and the track saved, then it loads open.
- **Undo.** Given a spot just placed, when Undo, then it is gone.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` describes it
- [ ] `make check` passes
