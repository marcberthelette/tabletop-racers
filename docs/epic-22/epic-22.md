---
type: epic
status: Complete
epic: "22"
updated: 2026-12-23
---
# Epic 22: wide road pieces

**Status:** Complete — 2026-12-23
**Kind:** Feature

## Goal
Players build tracks with a road that goes wide: a wide straight, a wide turn and pieces that lead from the narrow road into them. A first batch of new shapes; more follow over time.

## Specs, in build order
1. [[spec-22-01-piece-format]]: the pieces, the track check and the track code (`guarded`: the code is read by the server and shared links).
2. [[spec-22-02-race-rules]]: driving, progress, computer cars and live races over the pieces.
3. [[spec-22-03-server]]: the server takes and judges wide tracks (`guarded`: the lobby's protocol).
4. [[spec-22-04-drawing]]: the pieces on screen, and tracks with them kept on the phone.
5. [[spec-22-05-builder]]: placing, turning and flipping them.

The builder is last, so no wide track is made before the game and server can handle it. The game is published only with all five merged, and the server is updated at the same time.

## The pieces
![[spec-22-01-pieces.png]]

The numbers on the picture are used in every spec. 4 is 3 flipped.

## Answered by the owner (2026-12-23)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Which pieces first? | Pictures 1 to 6 |
| 3 | How wide is the wide road? | The wider option everywhere: 1.5 cells |
| 4 | Widening long or short? | Long, 2 by 2 |
| 5 | Left and right versions? | A Flip button in the builder |
| 6 | A wide start/finish line? | Not yet |
| 7 | A new track code version? | Yes; existing tracks, links and times stay |

## Out of scope
Wide start/finish, start or finish pieces; crossings, forks, chicanes, ramps and bridges; wide pieces in Generate or in the built-in tracks.

## Definition of done
- ~~All five specs are built and their scenarios pass as tests, written first~~ → accepted: the owner accepted on 2026-12-23 that tests exist and pass, but not all were seen failing first; all are built and pass
- [x] `docs/current/` describes the pieces
- [x] `make check` passes

## Status notes
Closed with these not tried by a person. The owner accepted them on 2026-12-23; automated tests are what covers them. The game was published that day at `e9fb508`; the server was not yet updated, which the owner will do later, so until then lobbies do not work and a wide track cannot be published.

- Dragging, turning and flipping the pieces with a finger on a real phone.
- How the wide road feels to drive, including falls.
- The wide track's picture on the leaderboard and in a lobby, by eye.
- A shared wide track link opening on a second phone.
- A live lobby race on a wide track against the updated server.
