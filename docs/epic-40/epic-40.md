---
type: epic
status: Specified
epic: "40"
updated: 2026-12-31
---
# Epic 40: new built-in tracks

**Status:** Specified — 2026-12-31
**Kind:** Feature

## Goal
Eight new built-in tracks that show what the game offers, one concept each, every one with obstacles, on a fresh leaderboard (#548). Built after [[epic-39]].

## Specs, in build order
1. [[spec-40-01-server-built-ins]]: the server and lobby know a built-in track with objects.
2. [[spec-40-02-new-tracks]]: the eight tracks.
3. [[spec-40-03-reset-boards]]: the owner's reset of the leaderboard.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | What does "redone" mean? | Regenerated and grouped by concept, such as only wide road, several jumps, somewhat simple. Every track has at least one obstacle. The eight show what the game has to offer |
| 3 | Who lays them out? | The generator, with the agent changing some where needed |
| 4 | Old times? | The owner resets the whole leaderboard with this epic |
| 5 | What does the reset wipe, and is a command built? | `make reset-boards`, run once by the owner: every time, ghost and try, and the old built-in tracks. Accounts, PINs and players' published tracks stay |
| 6 | Only once? | No: the owner runs it any time they want to reset the leaderboard |

## Out of scope
A to B, new pieces or obstacles, new worlds.
