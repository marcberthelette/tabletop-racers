---
type: epic
status: Complete
epic: "36"
updated: 2026-12-30
---
# Epic 36: checkpoint gates

**Status:** Complete — 2026-12-30
**Epic review:** done 2026-12-30
**Kind:** Feature

## Goal
Checkpoints are gates over the road, between two pieces, as in a typical racing game: a race asks for the gates in order and any route between them. They replace the tile waypoints of [[epic-21]].

## Specs, in build order
1. [[spec-36-01-gate-format]]: where gates are and how a track keeps them (`guarded`: the server runs it).
2. [[spec-36-02-gate-race]]: racing and checking through gates (`guarded`: the server runs it).
3. [[spec-36-03-gate-server]]: published gates and the run check on the server (`guarded`: the API contract).
4. [[spec-36-04-gate-keep-share]]: gates saved, shared and published from the phone.
5. [[spec-36-05-gate-art]]: the gate's art files.
6. [[spec-36-06-gate-drawing]]: gates in the race (`guarded`: deletes `nextTiles` from `src/game/`).
7. [[spec-36-07-gate-builder]]: the builder's Checkpoints screen (`guarded`: deletes the old waypoint code the server runs).

Built after [[epic-35]], whose art loader 36-06 uses. The server is updated (`make server`) before the game is published.

## Answered by the owner (2026-12-30)
The request: replace waypoints on tiles with the gates of typical racing games, placed between two pieces and shown as a banner above the road that looks somewhat 3D, which the car drives under. Mocks during design.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Which look? | Mock C, a slim chequered bar on two posts; numbers only in the builder, none in a race; one colour for the next gate and another for the others |
| 3 | What must a car do? | Every gate in order, then the finish, any route between, grass included; a gate is as wide as the road; posts are not solid |
| 4 | Do gates fully replace tile waypoints? | Yes; every track gets a gate about every 4 pieces, the maker adds or removes them, and old removed-tile choices are dropped |
| 5 | Old best times and boards? | Kept |
| 6 | Can a published track's gates change? | Its author can remove gates, never add them |
| 7 | A banner on the finish line? | Yes, a bigger chequered one without a number |
| 8 | The Next tile setting? | Removed; the gate colours show what is next |
| 9 to 17 | From the design and epic reviews | In the specs they change |

## Epic review
- 36-04 also sends a track's gates to lobby rooms and tournaments.
- 36-07 names every spec that must come before the waypoint code is deleted.
- 36-02 updates `racing.md` and `driving.md`.
- The list above marks 36-01 `guarded`.

## Live checks
The owner tried these on 2026-12-30, all good: racing with gates on phones, placing and removing checkpoints by touch in the builder, and publishing a track with custom gates to the real server.

## Out of scope
Gate times or splits, solid posts, gates that add time, sound, and gates in track pictures.

## Definition of done
- [x] All seven specs are built and their scenarios pass as tests, written first
- [x] `docs/current/` describes checkpoint gates in place of waypoints and Next tile
- [x] `make check` passes
