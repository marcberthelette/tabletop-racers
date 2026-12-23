---
type: epic
status: Specified
epic: "23"
updated: 2026-12-23
---
# Epic 23: collision

**Status:** Specified — 2026-12-23
**Kind:** Feature

## Goal
A player can turn collision on so that toy cars bump into each other: first against the computer's cars, later in a friends' race. Off, or with no other car, a race is as it is today.

## Specs, in build order
1. [[spec-23-01-contact-rules]]: the pure rules of two cars touching, and a race taking a push.
2. [[spec-23-05-grid-rules]]: eight start places behind the line.
3. [[spec-23-06-solo-grid]]: the grid against the computer, and the Start choice.
4. [[spec-23-02-solo-collision]]: the Collision choice in Race against, bumping the computer's cars, and times not saved.
5. [[spec-23-03-lobby-collision-server]]: the room's collision choice and the shuffled start order in the lobby rules and server.
6. [[spec-23-04-live-collision]]: the grid, that choice in the room, and bumping in a live race.
7. [[spec-23-07-hit-settings]]: how hard a hit is and whether a knocked car skids, solo. Built after 23-02 and before 23-03.

Specs 23-01, 23-05, 23-06 and 23-02 are solo. The owner tries them before multiplayer is started: specs 23-03 and 23-04 are not made `ready` until then, and they ship at the end in one pull request of their own, apart from the solo ones.

## Answered by the owner (2026-12-23)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Against computer cars, in lobby races, or both? | Both; multiplayer in its own specs and a separate pull request at the end, after everything is tried in solo against the computer |
| 3 | Do times count in a solo race with collision on and computer cars? | No; with no computer cars nothing changes |
| 4 | Who works out a hit in a lobby race? | Each phone moves only its own car; the server only passes positions |
| 5 | Where is a start grid used? | Every race with other cars, collision on or off; up to 8 racers |
| 6 | Where does the player start against the computer? | A choice: front (default), back or random |
| 7 | Who gets the front places in a lobby? | Shuffled at every start |

Ghosts never collide (in the question of answer 2).

## Out of scope
Damage, spinning, sparks or sound on a hit; computer cars that avoid or aim at others; collision with ghosts or with things on the table; a server that simulates the race; weapons.

## Definition of done
- [ ] All seven specs are built and their scenarios pass as tests, written first
- [ ] `docs/current/` describes collision
- [ ] `make check` passes
