---
type: epic
status: Complete
epic: "21"
updated: 2026-12-24
---
# Epic 21: track layers and waypoints

**Status:** Complete — 2026-12-24
**Kind:** Feature

## Goal
Tracks get layers on top of their tiles. The first is waypoints: every tile is one by default, and a track's maker can remove some so players cut past them. The layers are also the ground for obstacles, and waypoints for tracks that split, both later.

## Specs, in build order
1. [[spec-21-01-layer-format]]: the layer format.
2. [[spec-21-02-race-waypoints]]: racing and checking through waypoints.
3. [[spec-21-03-server-waypoints]]: published waypoints (`guarded`: the API contract).
4. [[spec-21-04-lobby-waypoints]]: waypoints in a lobby (`guarded`: the API contract).
5. [[spec-21-05-keep-and-share]]: saved, shared and raced on the phone.
6. [[spec-21-06-server-waypoints-on-phone]]: published waypoints reach the phone.
7. [[spec-21-07-lobby-screens]]: the game's side of the lobby.
8. [[spec-21-08-builder-waypoints]]: editing them.

Built after [[epic-20]]. The server is updated before the game is published.

## Answered by the owner (2026-12-23)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Are waypoints part of what makes a track unique? | They belong to the track, but in this epic a tile layout has one set of waypoints |
| 3 | Tracks that split into two courses? | Later; this is the groundwork |
| 4 | Before or after epic 20? | Design now, build after |
| 5 | Can waypoints change after publishing? | They can be removed, never added, with a warning that it cannot be undone |
| 6 | Best times when an unpublished track's waypoints change? | Cleared, after a confirmation |

## Out of scope
Forks, obstacles, surfaces, levels, computer cars taking shortcuts, waypoints on built-in tracks.

## Definition of done
- ~~All eight specs are built and their scenarios pass as tests, written first~~ → accepted: all are built and pass; the owner accepted on 2026-12-24 that some tests were written after the code or not seen failing first
- [x] `docs/current/` describes waypoints
- [x] `make check` passes
