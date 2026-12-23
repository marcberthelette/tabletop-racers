---
type: epic
status: Specified
epic: "25"
updated: 2026-12-23
---
# Epic 25: generation options

**Status:** Specified — 2026-12-23
**Kind:** Feature

## Goal
Generate makes the track the player asks for: small, medium or long, on skinny road, wide road or both (issue #363).

## Specs, in build order
1. [[spec-25-01-wide-start-format]]: the wide start/finish piece, the track check and the code (`guarded`).
2. [[spec-25-02-wide-start-race]]: racing over it.
3. [[spec-25-03-wide-start-server]]: the server takes it (`guarded`).
4. [[spec-25-04-wide-start-drawing]]: seeing and keeping it.
5. [[spec-25-05-builder-pieces]]: placing it; the start and finish pieces leave the palette.
6. [[spec-25-06-generator-rules]]: the length and road choices.
7. [[spec-25-07-generate-options]]: the panel behind Generate.

The server is updated before the game is published. The game is published only with 1 to 5 merged together.

## Answered by the owner (2026-12-23)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | What can be chosen? | Small, medium or long; skinny only, wide only or both |
| 3 | What does wide only do at the start? | A new wide start piece |
| 4 | Options in a panel on Generate, remembered? | Yes |
| 5 | Medium and both the first time? | Yes |
| 6 | The A to B start and finish | Remove them |

## Out of scope
A to B changes beyond the two pieces; new shapes other than the wide start/finish; changes to the built-in tracks.

## Definition of done
- [ ] All seven specs are built and their scenarios pass as tests
- [ ] `docs/current/` describes them
- [ ] `make check` passes
