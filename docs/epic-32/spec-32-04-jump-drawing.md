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
Provides: the tile picture used by the builder, the race and the track pictures; `hello.tracks: 4` in `src/live.js`, read by [[spec-32-03-jump-server]].

## Business rules
- A road in the gap is drawn whole, and a car in the air is drawn above every car and road.
- Lining loops of an open table follow the ramps and leave the gap clear.
- Saved tracks, links, track pictures, best times and ghosts work for jump tracks as for others.

## Decided by the agent
- Each ramp is a wedge with a lighter lip and two chevrons towards the gap.
- A flying car grows to 1.35 times at the middle of the flight, over a shadow that stays on the ground.
- Ghosts are drawn flat; a friend's car in a lobby is lifted while `air` is true.

## Acceptance scenarios
- **Flight.** Given a jump race on both emulated phones, when the car takes the ramp fast, then it is drawn larger in the air and normal after.
- **Road below.** Given a road in the gap, then it shows unbroken.
- **Keep.** Given a saved jump track, when the game is reloaded, then it is there and races.
- **Link.** Given a `T4` link, when opened, then the track loads.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]], [[tracks]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
