---
type: epic
status: In progress
epic: "35"
updated: 2026-12-30
---
# Epic 35: art from asset files

**Status:** In progress — 2026-12-30
**Epic review:** done 2026-12-30
**Kind:** Feature

## Goal
What lies on the table (cars, track, table, floor, items) is drawn from asset files instead of shapes in code, with the same look, so art and themes can change without code.

## Specs, in build order
1. [[spec-35-01-car-art]]
2. [[spec-35-02-car-from-files]]
3. [[spec-35-03-track-art]]
4. [[spec-35-04-track-from-files]]
5. [[spec-35-05-table-item-art]]
6. [[spec-35-06-table-items-from-files]]

## Epic review
- One shared `artTexture` function in 35-02, used by 35-04 and 35-06.
- Boost arrows with no race direction are the narrow file on any road (35-06).
- The floor's cream and the pictures' table colour stay world data, which a theme also sets (35-05).
- 35-01, 35-02, 35-03 and 35-05 list what they need from and give to each other.
- 35-04 and 35-06 add their files to the loader's list; a test compares list and folder.

## Answered by the owner
The request: start using assets instead of drawing everything by hand, for the car, obstacles, race track and everything else; an asset unless there is a good reason to draw. A later epic upgrades the whole asset library with better art.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Should the game look the same after this epic? | Yes; the files are made from today's shapes |
| 3 | Do players keep the 48 car looks? | Yes; layers that the code recolours |
| 4 | What stays drawn by code? | Confetti, headlight beams, brake and reversing glow, tyre marks, the next-piece highlight and the open table's dotted course |
| 5 | Does it include the interface? | No; another epic covers UI assets |
| 6 | Do the builder and track pictures take the race's look? | Yes, one set of files |

## Out of scope
Better art, a theme picker, interface art and sound.
