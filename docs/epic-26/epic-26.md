---
type: epic
status: Specified
epic: "26"
updated: 2026-12-24
---
# Epic 26: improved builder

**Status:** Specified — 2026-12-23
**Kind:** Feature

## Goal
Building a track is easier and forgiving: a mistake is one tap to take back, and a player can build a loop one piece at a time, offered only the pieces that work.

## Specs, in build order
1. [[spec-26-01-undo-redo]]: undo and redo buttons.
2. [[spec-26-02-offered-pieces]]: the rules for which pieces can go next.
3. [[spec-26-03-step-by-step]]: build from the start line, one offered piece at a time.

## Answered by the owner (2026-12-23)
1. A new epic, "improved builder".
2. Step by step keeps the top-down grid, with a car on the start pointing at the next empty spot, which is highlighted. Not a driver's view.
3. Step by step is split into its rules and its screen.

## Out of scope
A driver's view while building, step by step for A to B tracks, and keeping the undo history after the game is closed.
