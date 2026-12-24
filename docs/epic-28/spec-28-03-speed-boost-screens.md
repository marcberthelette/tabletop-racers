---
type: spec
status: Built
epic: "28"
updated: 2026-12-24
---
# Spec 28-03: drawing and placing the boost

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-28]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the boost in the race, track pictures and builder
**Guarded:** no

Drawing and the builder button are one spec: one drawing serves the road, the palette and the pictures.

## Outcome
A player puts a speed boost on a piece in the builder, sees it on the road and in every picture of the track, and races it, alone or with friends.

## Out of scope
Sound, a pickup animation, a held item.

## Contract
Needs: [[spec-27-01-surface-format]], [[spec-27-05-keep-and-share]]; [[spec-28-01-speed-boost-rules]] gives `item: "boost"`; [[spec-28-02-boost-lobby-server]] reads `hello.surfaces: 2`; [[spec-27-04-drawing]], [[spec-27-06-builder]] and [[spec-27-10-lobby-screens]] give the screens it adds to.
Provides: the game's `hello` carries `surfaces: 2` (was 1).

## Business rules
- The boost is drawn over the road and under the cars, and is told apart from the surfaces by shape as well as colour.
- Placing, removing, undo and saving work as for the other items ([[spec-27-06-builder]]).

## Decided by the agent
- Drawn in code, with no image file: yellow arrows (chevrons) in the middle of the piece, pointing the way of the race and following its shape; upright with no race direction.
- The builder's surfaces mode gets a seventh button, Boost, after Cup.
- The arrows do not move or blink.
- Only the player's own car shows flames, as with the drift boost.
- The arrows are sized to read on the builder's smallest cells (568 by 320), and the button uses the same drawing.
- The start/finish, start and finish refuse Boost as they refuse other items.

## Acceptance scenarios
- **Place.** Given a saved track in surfaces mode, when Boost is picked and a straight tapped, then arrows show on it.
- **Race.** Given that track saved, when the car drives over the arrows, then it speeds up and flames show.
- **Picture.** Given the track picker, then the track's card shows the arrows.
- **Small phone.** Given 568 by 320, then every item button is at least 44 pixels and on screen.
- **Room.** Given a host who picks a boost track, then the others' rooms draw the arrows and their race has them.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/builder.md` and `docs/current/look.md` describe it
- [ ] `make check` passes
