---
type: epic
status: Specified
epic: "29"
updated: 2026-12-24
---
# Epic 29: brake lights and headlight beams

**Status:** Specified — 2026-12-24
**Kind:** Feature

## Goal
The lights of [[epic-24]] are easier to see: red brake lights come on when a car brakes, and the front lights throw a beam.

## Specs, in build order
1. [[spec-29-01-brake-in-lobby]]: the lobby passes on who is braking.
2. [[spec-29-02-brake-lights]]: brake lights on the cars.
3. [[spec-29-03-headlight-beams]]: beams from the front lights.

The server is updated before the game is published.

## Answered by the owner (2026-12-24, on a voice call)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Whose brake lights light up? | Every car on the track but ghosts, friends' included |
| 3 | Which cars get beams? | Every car on the track but ghosts |
| 4 | How do the beams look? | Always on, soft and faint, about one tile long; the owner will judge by seeing them |
| 5 | Lit while reversing with the brake held? | Yes; white reversing lights are too much for now |

## Out of scope
Anything new on ghosts, white reversing lights, a setting to turn the lights off, night or darkness, beams that light other things.

## Definition of done
- [ ] All three specs are built and their scenarios pass as tests, written first
- [ ] `docs/current/look.md` and `docs/current/multiplayer.md` describe them
- [ ] The owner has looked on a phone
- [ ] `make check` passes
