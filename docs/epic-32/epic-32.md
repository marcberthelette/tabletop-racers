---
type: epic
status: Built
epic: "32"
updated: 2026-12-26
---
# Epic 32: jumps, crosses and junctions

**Status:** Built — 2026-12-26; the full check run is still to pass
**Kind:** Feature

## Goal
Players build tracks with a jump that can fly over another road, a cross where the track crosses itself, and junctions that split the road in two and join it again.

## Specs, in build order
Three steps, each published and played before the next is built.

**Jump**
1. [[spec-32-01-jump-format]]: the piece, the track check and the track code (`guarded`).
2. [[spec-32-02-jump-race]]: flying, progress, computer cars and the run check.
3. [[spec-32-03-jump-server]]: the server takes and judges it; lobbies (`guarded`).
4. [[spec-32-04-jump-drawing]]: seeing it, and keeping and sharing its tracks.
5. [[spec-32-05-jump-builder]]: placing it: you can try it from here.

**Cross**

6. [[spec-32-06-cross-format]]: the piece, a road passed twice, the code (`guarded`).
7. [[spec-32-07-cross-race]]: racing through it twice.
8. [[spec-32-08-cross-drawing]]: seeing it and keeping it.
9. [[spec-32-09-cross-builder]]: placing it.

**Junction**

10. [[spec-32-10-junction-format]]: the piece, split roads in the check and the code (`guarded`).
11. [[spec-32-11-junction-race]]: either way counts, and computer cars.
12. [[spec-32-12-junction-drawing]]: seeing it and keeping it.
13. [[spec-32-13-junction-builder]]: placing it.

Within a step the builder is last, so no such track is made before the game and server can handle it. A step is published only with all its specs merged, and the server is updated before each publish.

The cross and junction steps have no server spec: [[spec-32-03-jump-server]] makes the server accept by code version, so a new code needs only the shared rules; their format specs test publishing.

## Answered by the owner (2026-12-26)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | What does a jump do? | A car that misses is not put back: the player drives back to the jump and takes it. Another road can be in the gap |
| 3 | Is the cross flat? | Yes: same level, cars can bump |
| 4 | Junction and reverse junction one piece? | Yes: one piece, turned and flipped; the race direction decides |
| 5 | Must every split join again, either way counting? | Yes |
| 6 | All at once or in steps? | Steps: jump, cross, junctions |

## Out of scope
Ramps up and down, raised road and bridges, chicanes, wide versions of the new pieces, the new pieces in Generate or the built-in tracks, routes that do not join again, a split inside a split.

## Definition of done
- [x] All thirteen specs are built and their scenarios pass as tests, written first
- [x] `docs/current/` describes the pieces
- [ ] `make check` passes
