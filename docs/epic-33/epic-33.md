---
type: epic
status: In progress
epic: "33"
updated: 2026-12-27
---
# Epic 33: better builder

**Status:** In progress — 2026-12-27
**Kind:** Feature

## Goal
The builder shows the kind of table being built, road or open, and has two generators: one for the track itself, jumps, crosses and junctions included, and one for the obstacles on it.

## Specs, in build order
1. [[spec-33-01-open-table-view]]: the Road / Table switch and the open table's pieces in the builder.
2. [[spec-33-02-generator-extras]]: Generate places jumps, crosses and junctions, with an Extras choice.
3. [[spec-33-03-obstacle-generator]]: the rules that place obstacles on a track.
4. [[spec-33-04-obstacle-button]]: Generate obstacles, while editing obstacles.

The Extras choice stays in spec 33-02 with its rules: it is one row of two buttons and one saved setting.

## Answered by the owner
The request: an option to switch between roads and open table, which switches all of the tiles; Generate uses the new tiles too; while editing the obstacle layer, a new generate button adds obstacles randomly. Two generators: one for the track, one for the obstacles on it.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Where is the switch, and what changes? | Always on the builder screen, replacing the one in More. Palette and grid show cereal-lined pieces with no road; the shapes stay |
| 3 | What are the "new tiles"? | Jump, Cross and Junction; Generate also follows the switch |
| 4 | Can they be turned off? | Yes, Extras: Yes / No in the Generate panel, on by default |
| 5 | What does the obstacle generator place? | Honey, milk, juice, crumbs, cereal and cups, Few / Some / Many, replacing what is there; no boost pads |

## Out of scope
New piece shapes; new obstacle kinds; extras or obstacles in a tournament's random tracks; placing random boosts or boost pads.
