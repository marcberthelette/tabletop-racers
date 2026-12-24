---
type: epic
status: Built
epic: "28"
updated: 2026-12-24
---
# Epic 28: power ups

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Kind:** Feature

## Goal
Players put helpful items on their tracks that a car uses by driving over them. The first is a speed boost.

## Specs, in build order
1. [[spec-28-01-speed-boost-rules]]: the boost as an item of a track, and its effect on driving.
2. [[spec-28-02-boost-lobby-server]]: the lobby keeps games that cannot read a boost out.
3. [[spec-28-03-speed-boost-screens]]: drawing it and placing it in the builder.

Built after [[epic-27]], on its surface layer. The server is updated before the game is published.

## Answered by the owner (2026-12-24, on a voice call)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one, after surfaces and objects |
| 2 | What is the first power up? | A speed boost of about a second and a half, used at once on driving over it |

## Out of scope
Held or stored items and a use button, a very fast start, other power ups, boosts on built-in tracks or in Generate.

## Definition of done
- [x] All three specs are built and their scenarios pass as tests, written first
- [x] `docs/current/` describes the speed boost
- [ ] `make check` passes
