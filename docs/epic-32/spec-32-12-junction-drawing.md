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
Needs: [[spec-32-10-junction-format]] `T6`, `kerbs`; [[spec-32-11-junction-race]] `nextTiles`; [[spec-32-03-jump-server]] reads `hello.tracks`; [[spec-32-08-cross-drawing]] sets 5 and entry version 8. Provides: the tile picture; `hello.tracks: 6`.

## Business rules
- Both awaited pieces are tinted until one way is finished.
- Saved tracks, links, track pictures, best times and ghosts work as for other tracks.

## Decided by the agent
- The picture is the two roads joined, with no arrow: the same piece splits or joins.
- A junction track, unfinished ones included, is saved as entry version 9 in `src/storage.js`, winning over 2 to 8.
- The picture is `tileSvg("junction", world, flip)`, one cell; track pictures and the race scene honour `flip` on it.

## Acceptance scenarios
- **Seen.** Given a split raced on both emulated phones, then both first pieces are tinted.
- **Keep and link.** Given a saved junction track, when reloaded or opened from its link, then it races.
- **Flipped.** Given a flipped junction, then its side road is drawn on the other side.
- **Online.** Given `hello.tracks: 6`, then a lobby race on a junction track starts.
- **Open table.** Given a junction, then both roads are clear of lining loops.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]], [[tracks]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
