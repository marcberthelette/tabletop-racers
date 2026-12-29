---
type: spec
status: Built
epic: "34"
updated: 2026-12-29
---
# Spec 34-07: the Tiles screen

**Status:** Built — `make check` on the iPhone browser is owed to CI (2026-12-29)
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: a screen to turn tiles off and on
**Guarded:** no

## Outcome
Tiles, on the builder menu, shows every tile; the player turns off the ones they do not want and can turn them on again there.

## Out of scope
The surfaces and obstacles; per-track tile sets.

## Contract
Needs: `OPTIONAL_PIECES` and `off` of [[spec-34-03-tile-rules]], the palette of [[spec-34-05-manual-builder]], the button row of [[spec-34-04-builder-menu]].
Provides: `openTiles()`, which returns to the screen that opened it, and `piecesOff()`, a fresh `Set` of `OPTIONAL_PIECES` names, also for [[spec-34-08-generate-screen]].

## Business rules
- Every piece the builder offers is shown; straight, curve and start/finish are marked as always on.
- A tap turns a piece off or on, at once, and is kept on the phone. It is not a change to any track.
- A piece that is off is not in the palette, the "..." panel, Step by step or a generated lap.
- A track that holds it keeps it: it shows, moves, turns, races and saves as before.
- A stored value that does not read, or names unknown pieces, leaves those pieces on.
- Turned on again, a piece comes back to the palette's order where it was.

## Answered by the owner
| Question | Answer |
| --- | --- |
| What does turning a tile off do? | Hidden from the builder and Generate; tracks keep it; it can be turned on again in the same screen |

## Decided by the agent
- `piecesOff()` feeds the palette, Step by step and Generate (today's panel until [[spec-34-08-generate-screen]]); tournament tracks ignore it.
- The choice is kept in the settings entry. The screen shows the pieces in the palette's first order, off ones dimmed.
- The choice is one per phone, not sent to the server and not part of a saved track.

## Acceptance scenarios
- **Off.** Given Jump turned off, then neither the palette nor "..." has it.
- **Kept on track.** Given a track with a jump and Jump off, when opened, then the jump is there and Race works.
- **Back on.** Given Jump off, when tapped again in Tiles, then it is offered.
- **Locked.** Given Straight, when tapped, then it stays on.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the screen tests came after the code)
- [x] The screen passes the layout test at all three sizes
- [x] `docs/current/` says how it works now
- [ ] `make check` passes
