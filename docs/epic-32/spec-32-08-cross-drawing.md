---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-08: cross drawing

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the game's screens: drawing the cross and keeping cross tracks
**Guarded:** no

## Outcome
Players see the cross, and its tracks are saved, shared and raced online.

## Out of scope
The builder's palette ([[spec-32-09-cross-builder]]).

## Contract
Needs: [[spec-32-06-cross-format]] `kerbs`; [[spec-32-07-cross-race]]; [[spec-32-03-jump-server]] reads `hello.tracks`; [[spec-32-04-jump-drawing]] sets 4, entry version 7 and the clear gap. Provides: the tile picture; `hello.tracks: 5`.

## Business rules
- The two roads meet flat, with no kerb across either.
- The next-tile tint shows the cross when its pass is next.
- Open table lining loops follow the four corners and leave both roads clear.
- Saved tracks, links, track pictures, best times and ghosts work as for other tracks.

## Decided by the agent
None
- A cross track is saved as entry version 8 in `src/storage.js`, which wins over versions 2 to 7.
- Open table loops (`src/game/objects.js`, unit test first) and picture dots (`courseSvg`) use `kerbs`, keeping a jump's gap clear.
- The picture is `tileSvg("cross", world)`: one cell, two straights, both edges under both roads.

## Acceptance scenarios
- **Seen.** Given an eight raced on both emulated phones, then the cross shows both roads.
- **Keep and link.** Given a saved eight, when reloaded or opened from its link, then it races.
- **Online.** Given `hello.tracks: 5`, then a lobby race on a cross track starts.
- **Tint and open table.** Given the cross is next, then it is tinted; on an open table both roads are clear of loops.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[tracks]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
