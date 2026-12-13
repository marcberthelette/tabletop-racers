---
type: epic
status: Complete
epic: "02"
updated: 2026-12-13
---
# Epic 02: race your own tile track

**Status:** Complete — 2026-12-13
**Kind:** Feature

## Goal
On a phone in landscape, a player builds a track from tiles, then races one toy car around it against the clock, on a breakfast table.

## Specs, in build order
1. [[spec-02-01-tile-track]]: the track model and its checks. Rules and unit tests only.
2. [[spec-02-02-drive]]: drive the car on a built-in track: handling, controls, camera.
3. [[spec-02-03-race]]: race modes, countdown, timer, best times, built-in tracks.
4. [[spec-02-04-builder]]: build, check, save and race your own track.
5. [[spec-02-05-breakfast-table]]: the breakfast-table look, with worlds and cars as data.
6. [[spec-02-06-go-live]]: the game at `tabletop-racers.marcberthelette.com`, over HTTPS, before any publish that saves times. Mostly owner steps; can run alongside 02-03.

Each spec replaces part of the starter game ("walk to the targets"); the architecture gate stays.

## Answered by the owner (2026-12-11)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Name | Tabletop Racers (working name) |
| 2 | Orientation | Landscape, locked; portrait shows "turn your phone" |
| 3 | Camera | Close, follows the car, north always up; the builder shows the whole grid |
| 4 | Tiles | Square grid, edge to edge: straight, curve, start/finish (laps), start and finish (A to B) |
| 5 | Look | Drawn in code, no image files; one world (breakfast table) and one car in this epic; more worlds and cars later, as data |
| 6 | Opponents | None: race the clock. A ghost of the best run is a later spec |
| 7 | Saving | On the phone only: own tracks and best times, plus 2 to 3 built-in tracks. Sharing later |
| 8 | Publishing | Public repository. `make publish` (the owner's command) commits the built game to the `gh-pages` branch, served by GitHub Pages. Nothing publishes on merge |

## Out of scope
Computer opponents, ghosts, multiplayer, sharing tracks, accounts or any server, sound, more worlds or cars, crossings and junctions, publishing on merge.
