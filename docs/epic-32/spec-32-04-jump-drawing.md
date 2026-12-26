---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-04: jump drawing

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the game's screens: drawing the jump and the flight, and keeping jump tracks
**Guarded:** no

## Outcome
Players see the ramps, the gap and cars flying over it, and jump tracks can be saved, shared by link and raced online.

## Out of scope
Placing the piece ([[spec-32-05-jump-builder]]). Sound.

## Contract
Needs: [[spec-32-01-jump-format]] `jumpParts`, `borders`; [[spec-32-02-jump-race]] `DriveState.air` and `air` on a friend's car.
Provides: the tile picture used by the builder, the race and the track pictures; `hello.tracks: 4` in `src/live.js`, and `sendPosition` there passes `a` on; both read by [[spec-32-03-jump-server]].

## Business rules
- A road in the gap is drawn whole, and a car in the air is drawn above every car and road.
- Lining loops of an open table follow the ramps and leave the gap clear.
- Saved tracks, links, track pictures, best times and ghosts work for jump tracks as for others.

## Decided by the agent
- Each ramp is a wedge with a lighter lip and two chevrons towards the gap.
- A flying car grows to 1.35 times at the middle of the flight, over a shadow that stays on the ground.
- Ghosts are drawn flat; a friend's car in a lobby is lifted while `air` is true.
- A jump track is saved as entry version 7 in `src/storage.js`, so an older game says "newer" and does not offer to delete it.
- The lining loops are a rules change in `src/game/objects.js`, unit test first: none in the gap, the crossing road left passable.
- Ramps are drawn on an open table too.
- The picture is `tileSvg("jump", world)`, 1 column by 3 rows with a see-through gap, rotated when level.
- A flying car is scaled by `1 + 0.35 × sin(π × air)`; a friend's by a fixed 1.35, as `air` is only true or false. Computer cars are lifted like the player's.
- In the air a car leaves no tyre marks and shows no headlight beams or flames.
- The next-tile tint is on the ramps only; table decoration stays out of the gap.
- Entry version 7 wins over the surface and spot versions (5 and 6).

## Acceptance scenarios
- **Flight.** Given a jump race on both emulated phones, when the car takes the ramp fast, then it is drawn larger in the air and normal after.
- **Road below.** Given a road in the gap, then it shows unbroken.
- **Keep.** Given a saved jump track, when the game is reloaded, then it is there and races.
- **Link.** Given a `T4` link, when opened, then the track loads.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]], [[tracks]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
