---
type: spec
status: Specified
epic: "34"
updated: 2026-12-29
---
# Spec 34-01: table sizes

**Status:** Specified — 2026-12-29
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** rules and drawing: a track has a table size, kept, raced and shared
**Guarded:** no

## Outcome
A track can sit on a Small (8 by 6), Medium (12 by 8, today's) or Large (16 by 10) table. It is raced, drawn, saved and shared by link on that table.

## Out of scope
Choosing a size on screen ([[spec-34-04-builder-menu]]); the server and the lobby ([[spec-34-02-table-size-server]]); random tracks ([[spec-34-03-tile-rules]]); other sizes.

## Contract
Provides, in `src/game/`:
- `TABLES = { small: [8, 6], medium: [12, 8], large: [16, 10] }` and `tableSize(track)`, the name of its `cols` and `rows`. `MAX_COLS` = 16 and `MAX_ROWS` = 10 are limits only. Every default that means "the table of a track that says nothing" (`emptyTrack`, `readCode` without `at`, `generateLap`) is Medium.
- `resize(track, size)`: the track on that table with its pieces' box and its spots moved together and centred, or null when the box does not fit.
- The `O1` character of the layers string gains two bits: 4 Small, 8 Large. Medium writes neither. 4 and 8 together are `bad`; above 11 is `newer`.
- A code of version `T7` for a track whose pieces' box is wider than 12 or taller than 8: the format of `T6` with the larger limits. Any box of 12 by 8 or less keeps the code it has today. `MAX_CODE` and `MAX_LAYERS` grow to fit.
- `spots` offsets reach `dx` -31 to 31 and `dy` -19 to 19.
- A saved entry of version 10 for a track that is not Medium.

Additive: every code, id and saved entry that exists reads as today. An older game reads `T7` and the new bits as a newer version's.

Provides to [[spec-34-02-table-size-server]]: the reader above, `hello.tracks` 7 and `hello.surfaces` 4 sent by the phone. Provides to [[spec-34-04-builder-menu]]: `TABLES`, `resize`.

## Business rules
- A Medium track has the same code, id, times, ghosts and boards as today.
- The same pieces on two table sizes are two tracks, each with its own times and board.
- A track read from its id sits in the middle of the table the id says. A Small id whose box does not fit is `bad`.
- The race, the camera, the computer's cars, the off-table rule and every track drawing use the track's own `cols` and `rows`.
- Built-in tracks and a tournament's random tracks stay Medium.
- A saved unfinished track keeps its size.

## Answered by the owner
| Question | Answer |
| --- | --- |
| What is "table size"? | A real table that is raced on, kept with the track; today's is Medium |

## Decided by the agent
- Small is 8 by 6 and Large is 16 by 10; Medium is today's table. Large stops at 16 wide because a spot's offset is written in one character.
- The size is part of the track's identity, written beside "open table".
- A box bigger than Medium takes a new code version so that an older game says it needs an update.

## Acceptance scenarios
- **Unchanged.** Given each built-in and a saved track from before, then their codes and ids are the same.
- **Small round trip.** Given a Small track with spots, when its id is read, then it is Small and the spots are the same relative to the start.
- **Large code.** Given a box 14 wide, then the code is `T7` and reads back.
- **Too big.** Given a box 9 wide, when resized to Small, then null.
- **Edge.** Given a Small track, when the car passes the edge of the 8 by 6 table, then it falls.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says how it works now
- [ ] `make check` passes
