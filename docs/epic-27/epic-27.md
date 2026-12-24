---
type: epic
status: Built
epic: "27"
updated: 2026-12-24
---
# Epic 27: surfaces and objects

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Kind:** Feature

## Goal
Players lay honey, milk, juice, crumbs, cereal and juice cups on top of a track they have, to make a new race that needs more than steering.

## Specs, in build order
1. [[spec-27-01-surface-format]]: surfaces in the track's identity.
2. [[spec-27-02-surface-driving]]: honey, milk, juice and crumbs.
3. [[spec-27-03-objects]]: cups and cereal.
4. [[spec-27-05-keep-and-share]]: saving, times and links.
5. [[spec-27-04-drawing]]: drawing them.
6. [[spec-27-06-builder]]: placing them: you can try the feel from here.
7. [[spec-27-07-server]]: publishing and boards.
8. [[spec-27-08-lobby-server]]: the lobby server.
9. [[spec-27-09-published-on-phone]]: publishing and racing online.
10. [[spec-27-10-lobby-screens]]: multiplayer.

Built after [[epic-26]]. The server is updated before the game is published.

## Answered by the owner (2026-12-24)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | The next one, a new one |
| 2 | Is a track with surfaces a separate race? | A layer on an existing layout, part of the track's unique identifier: two tracks, two leaderboards |
| 3 | What do milk and juice do? | Both slippery; honey slows, crumbs slow a little |
| 4 | In a live race, does everyone see cereal move the same way? | No: each phone moves its own |
| 5 | How far does this epic go? | Sharing, leaderboards and multiplayer, the phone parts first |

## Out of scope
Surfaces on built-in tracks or in Generate, syncing cereal between phones, filtering tracks by surface, levels, ramps and forks.

## Definition of done
- [x] All ten specs are built and their scenarios pass as tests, written first
- [x] `docs/current/` describes surfaces and objects
- [ ] `make check` passes
