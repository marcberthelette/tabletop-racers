---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-12: junction drawing

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the game's screens: drawing junctions and keeping their tracks
**Guarded:** no

## Outcome
Players see the two roads and both next tiles, and junction tracks are saved, shared and raced online.

## Out of scope
The builder's palette ([[spec-32-13-junction-builder]]). An arrow telling which way is shorter.

## Contract
Needs: [[spec-32-10-junction-format]] `kerbs`; [[spec-32-11-junction-race]] `nextTiles`. Provides: the tile picture; `hello.tracks: 6`.

## Business rules
- Both awaited pieces are tinted until one way is finished.
- Saved tracks, links, track pictures, best times and ghosts work as for other tracks.

## Decided by the agent
- The picture is the two roads joined, with no arrow: the same piece splits or joins.

## Acceptance scenarios
- **Seen.** Given a split raced on both emulated phones, then both first pieces are tinted.
- **Keep and link.** Given a saved junction track, when reloaded or opened from its link, then it races.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]], [[tracks]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
