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
2. [[spec-05-02-dim-next-tile]]: the Next tile slider of [[spec-07-06-settings-sliders]] goes below Off to dim the next tile, at the same strengths; built after it.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What is shown? | The next tile the race is waiting for is tinted |
| 2 | How is it chosen? | A setting: how strong the tint is, as a percentage; 0 means off, is the default and reads "Off" |
| 3 | Dim as well as tint? (2026-12-13 and 2026-12-15, [[spec-05-02-dim-next-tile]]) | Yes: minus dims the next tile itself, plus tints it; the 07-06 slider is extended to −60% to 60% in steps of 10, built after it |

## Out of scope
Showing more than the next tile, arrows or a route line, changing how tiles count.
