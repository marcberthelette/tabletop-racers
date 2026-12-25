---
type: spec
status: Complete
epic: "30"
updated: 2026-12-25
---
# Spec 30-05: the builder

**Status:** Complete — 2026-12-25
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the builder and saving on the phone
**Guarded:** no

## Outcome
A player turns a track into an open table, turns on random boosts, and drops spills and objects anywhere on the table.

## Out of scope
Editing the border cereal. Placing boost pads: no longer offered.

## Contract
Needs: [[spec-30-01-format]] for `open`, `boosts`, `spots`; [[spec-30-04-drawing]] for the pictures, `spotSvg(type)` and `spotsSvg(track)`; [[spec-30-02-driving]] and [[spec-30-03-random-boosts]] (wired by [[spec-30-04-drawing]]) for the test drive.
Provides: saved tracks holding them, written and read back by `src/storage.js`; [[spec-30-08-phone]] builds links, publishing and multiplayer on that.

## Business rules
- Changing an option or a spot is an edit: Save, Undo, Redo and the new-track-or-replace choice treat it as surfaces do today.
- Spots never change the track check: a track that can be raced still can.
- A cup or heap cannot be centred in the start/finish, start or finish cell; a spill may spread over it.
- Boost pads already on a track stay, and can be removed, never added.
- A tap less than half a tile from a spot's centre changes that spot; elsewhere it places a new one.
- A tap on a boost pad's arrows with no spot there removes the pad; a spill is dragged onto a pad.
- New track clears the spots and both switches; Generate and step-by-step's "Clear the grid" clear the spots and keep the switches.
- A start piece moved or generated under a cup or heap removes it in the same undo step, and says why.
- With a kind picked, a tap on another kind's spot replaces it with the picked kind's smallest size.

## Decided by the agent
- The droplet button offers Honey, Milk, Juice, Crumbs, Cereal and Cup. A tap on the grid drops the kind's smallest size at the nearest half tile; each tap on the spot goes one size up, and after the largest removes it, as turning changes a piece.
- A spot can be dragged, and dragged off the grid to remove it.
- "Open table" and "Random boosts" are two switches in the More panel.
- At 40 spots it says "No more room for spills".
- Saved tracks with spots or options get a new storage format number, so older games report them as newer.
- Every piece edit keeps `open`, `boosts` and `spots`; `sameEdit`, `sameTiles` and `itemsKey` count them.
- The droplet button shows only for a raceable track; spots stay while the track is broken.
- Spots drag only in droplet mode, where pieces do not. A spot dragged onto another replaces it.
- Points run from 0 to 12 across and 0 to 8 down.
- The whole start, finish or start/finish piece and its edge refuse a cup or heap centre, with the reason shown.
- The two switches leave More open, fit at 568 by 320, and use the tap guard.
- Of several spots within half a tile of a tap, the nearest changes, then the one on top; a tap that near a pad's arrows counts as on the pad.
- A start piece's edge counts as centred on it; the removal rule also covers placing, turning, flipping and step-by-step. A cup dragged there snaps back with the reason; one there from a link stays hidden and a tap removes it.
- Spots and switches on an unraceable track are saved too, and count for "Discard changes?" and Generate's replace question.
- A published track is resurfaced when its `surfaces` string changes.
- `isTrackCode` in `src/storage.js` accepts `O1` and `P1`, so their times upload.
- A published track is compared by `surfaces` only when raceable, else by `itemsKey`, so saving half-done work keeps its link.
- Needs also `SPOT_TYPES` and `MAX_SPOTS`, and 30-02's `onLine`.
- `entryText` keeps `open`, `boosts` and `spots` for unfinished tracks; the storage format number is 6, and higher reads as newer.
- This spec removes the old item buttons, `setItem` and the builder's use of the retired item names.
- Off-table spots from a link are kept and count toward 40 until cleared. The spot layer takes no pointer events; the grid finds the spot tapped.

## Answered by the owner
- Spills can be placed anywhere, off the road and touching it.
- Each kind has sizes and layouts changed by tapping.
- The builder only places the new kind.

| # | Question | Answer |
| --- | --- | --- |
| 5 | Which size does a first tap drop? | The smallest; taps go up, then remove |
| 6 | How is an old boost pad removed? | Tap its arrows with no spot there; drag spills onto it |
| 7 | Where does a tap change a puddle? | Within half a tile of its centre; elsewhere places a new one |
| 8 | Do Generate, New track and Clear the grid keep spots and switches? | New track clears both; the others clear spots and keep switches |
| 9 | A start piece moved or generated under a cup or heap? | Remove it in the same undo step, and say why |
| 12 | With Milk picked, what does tapping a honey puddle do? | Replaces it with the smallest milk |

## Acceptance scenarios
- **Place.** Given a raceable track, when Honey is picked and an empty spot of the table tapped, then a puddle appears there.
- **Cycle.** Given a puddle, when tapped, then it changes size; after the last it goes.
- **Switches.** Given More, when Open table is turned on and the track saved, then it loads open.
- **Undo.** Given a spot just placed, when Undo, then it is gone.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [x] `make check` passes

## Verified live
- 2026-12-25, the owner: placing, resizing and dragging spills works on a real phone.
