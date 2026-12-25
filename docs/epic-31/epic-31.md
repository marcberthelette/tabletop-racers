---
type: epic
status: Specified
epic: "31"
updated: 2026-12-25
---
# Epic 31: tournament

**Status:** Specified — 2026-12-25
**Kind:** Feature

## Goal
A player races 4 or 8 tracks back to back, against the computer or against friends, scores points by finishing place and field size, and a winner is named at the end. The tracks are picked by hand or drawn at random.

## Specs, in build order
1. [[spec-31-01-tournament-rules]]: the pure rules: points, standings, the grid of each race, the track draw, and finishing the computer's cars.
2. [[spec-31-02-solo-tournament]]: the tournament screens against the computer. The owner can try it here.
3. [[spec-31-03-lobby-tournament-server]]: the tournament in the lobby rules and server.
4. [[spec-31-04-lobby-tournament-screens]]: the tournament in the friends' room.

## Answered by the owner (2026-12-25)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | What does the qualifying lap set, and how often does it run? | No qualifying for now. The first race's grid is random; each later grid follows the tournament standings or their reverse, as an option |
| 3 | How are points scored? | 15, 12, 9, 6, 4, 2, 1, 0 for 8 racers; with fewer, the last values of that list, so only last place scores nothing |

## Out of scope
A qualifying lap; rejoining after a dropped connection; keeping a tournament across a reload or an app restart; a history of tournaments, or tournament results on any board; A to B tracks; more than 3 computer cars; computer cars in a friends' tournament.

## Definition of done
- [ ] All four specs are built and their scenarios pass as tests, written first
- [ ] `docs/current/` describes the tournament
- [ ] `make check` passes
