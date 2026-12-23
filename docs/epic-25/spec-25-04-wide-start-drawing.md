---
type: spec
status: Specified
epic: "25"
updated: 2026-12-23
---
# Spec 25-04: wide start drawing and keeping

**Status:** Specified — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the frontend that shows and keeps wide start tracks: race scene, track pictures, storage
**Guarded:** no

## Outcome
A wide start track from a link, the online list or a lobby shows its start line across the wide road, can be raced and stays saved.

## Out of scope
Placing it in the builder ([[spec-25-05-builder-pieces]]).

## Contract
Needs: [[spec-25-01-wide-start-format]] and [[spec-25-02-wide-start-race]]; [[spec-25-03-wide-start-server]] for online and lobby tracks.
Provides: `tileSvg("wideStartFinish", world)`, `trackSvg(track, world)` and the race scene draw the piece; a saved entry holding it is **format version 4**, the same fields as version 3.
The game's lobby `hello` (`src/live.js`) gains `tracks: 3` beside `protocol`, which [[spec-25-03-wide-start-server]] reads. Additive.

## Business rules
- The start line crosses the whole road, drawn as on the narrow start.
- An entry without the new piece keeps version 2 or 3.
- An older game reading version 4 says "Saved by a newer version: reload" and never saves over or deletes it.
- The next-tile mark covers both cells, and no prop lies on them.

## Decided by the agent
- Version 4, because an older game would call an unknown piece in a version 3 entry broken.
- The line is drawn as on the narrow start on each surface, across the whole road, with squares the same size, at all four rotations.
- Unfinished entries holding the piece are version 4 too; versions 2 to 4 are read, 5 and higher are newer.
- Tests cover the next-tile mark, the props, and that a version 5 entry is left untouched.
- `formatOf` checks for `wideStartFinish` before `isWide`; the tests that use version 4 as "newer" move to 5.
- The race scene draws the line as 24 by 2 squares; pictures draw it from x = 0.25 to 1.75. The game always sends `tracks: 3`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which spec makes the game send `tracks: 3`? | This one |

## Acceptance scenarios
- **Link.** Given a `T3` link, when opened and added, then it shows the line across the wide road and can be raced to the finish.
- **Reload.** Given it saved, when the page reloads, then it is there with its best time.
- **Hello.** Given the game opening the lobby socket, then its `hello` holds `protocol: 2` and `tracks: 3`.
- **Pictures.** Given the picker and a lobby room, then the track's picture matches.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[tracks]], [[racing]] and [[look]] in `docs/current/` describe it
- [ ] `make check` passes
