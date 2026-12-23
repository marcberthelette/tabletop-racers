---
type: spec
status: Specified
epic: "22"
updated: 2026-12-23
---
# Spec 22-04: drawing and keeping

**Status:** Specified — 2026-12-23
**Epic:** [[epic-22]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the frontend that shows and keeps wide tracks: the race scene, track pictures and storage

## Outcome
A wide track, received by a link, the online list or a lobby, looks like the picture, can be raced and stays saved on the phone.

## Out of scope
Making or changing one in the builder ([[spec-22-05-builder]]).

## Contract
Needs: [[spec-22-01-piece-format]] gives `footprint`, `borders`, `ports` and the codes; [[spec-22-02-race-rules]] gives the race.
Provides: `tileSvg(type, world, flip)` draws a piece unturned in a box of its columns by rows, and `trackSvg` a whole layout; [[spec-22-05-builder]] uses both. A saved entry whose track has a new type is format version 3, the same fields as version 2.

## Business rules
- What is drawn as road is what drives as road: both come from `borders`.
- Raised edges and the seam at a joint are as on the old pieces, the seam as wide as the road there.
- No prop lies in a footprint.
- The next-tile mark covers the whole footprint.
- An entry of only old types stays version 2. An older game reading version 3 says "Saved by a newer version: reload" and never deletes or saves over it.

## Decided by the agent
- Version 3 entries, so a tab with the old game never calls a wide track broken.

## Acceptance scenarios
- **Link.** Given a `T2` link, when opened and added, then the track shows its wide road and can be raced to the finish.
- **Reload.** Given it saved, when the page reloads, then it is still there with its best time.
- **Pictures.** Given the picker, the leaderboard and a lobby room, then a wide track's picture matches its shape.
- **Newer entry.** Given a version 4 entry, then it is kept and reported as newer.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[tracks]], [[racing]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
