---
type: epic
status: Specified
epic: "05"
updated: 2026-12-13
---
# Epic 05: show the next tile

**Status:** Specified — 2026-12-13
**Kind:** Feature

## Goal
A player who wants to can see which tile the race is waiting for next, tinted or dimmed, so a missed tile is never a mystery.

## Specs, in build order
1. [[spec-05-01-next-tile]]: a setting that tints the next tile to pass, from Off to a stronger tint.
2. [[spec-05-02-dim-next-tile]]: the same setting can dim the next tile instead of tinting it, at the same strengths.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What is shown? | The next tile the race is waiting for is tinted |
| 2 | How is it chosen? | A setting: how strong the tint is, as a percentage; 0 means off, is the default and reads "Off" |
| 3 | Dim as well as tint? (2026-12-13, [[spec-05-02-dim-next-tile]]) | Yes: Off, Tint or Dim, at the same percentages; Dim darkens the next tile itself |

## Out of scope
Showing more than the next tile, arrows or a route line, changing how tiles count.
