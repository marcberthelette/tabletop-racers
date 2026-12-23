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
2. [[spec-23-02-solo-collision]]: the Collision choice in Race against, bumping the computer's cars, and times not saved.
3. [[spec-23-03-lobby-collision-server]]: the room's collision choice in the lobby rules and server.
4. [[spec-23-04-live-collision]]: that choice in the room, and bumping in a live race.

Specs 1 and 2 are solo. The owner tries them before multiplayer is started: specs 3 and 4 are not made `ready` until then, and they ship at the end in one pull request of their own, apart from the solo ones.

## Answered by the owner (2026-12-23)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Against computer cars, in lobby races, or both? | Both; multiplayer in its own specs and a separate pull request at the end, after everything is tried in solo against the computer |
| 3 | Do times count in a solo race with collision on and computer cars? | No; with no computer cars nothing changes |
| 4 | Who works out a hit in a lobby race? | Each phone moves only its own car; the server only passes positions |

Ghosts never collide (in the question of answer 2).

## Out of scope
Damage, spinning, sparks or sound on a hit; computer cars that avoid or aim at others; collision with ghosts or with things on the table; a server that simulates the race; weapons.

## Definition of done
- [ ] All four specs are built and their scenarios pass as tests, written first
- [ ] `docs/current/` describes collision
- [ ] `make check` passes
