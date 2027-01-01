---
type: spec
status: Complete
epic: "39"
updated: 2027-01-01
---
# Spec 39-09: Generate obstacles lays the flat box

**Status:** Complete — 2027-01-01
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the obstacle generator
**Guarded:** no

## Outcome
Generate obstacles also sets flat cereal boxes, with their spills, around the track.

## Out of scope
New amounts and choosing which objects.

## Contract
Needs: [[spec-39-06-flat-box-rules]] (types, `spotBar`, the loops). Stands without the art. Changes [[spec-39-04-object-generator]]: same call, same seed rule, one kind more.

## Business rules
- The rules of [[spec-39-04-object-generator]] hold for the flat box: allowed by `spotBar`, clear of the start area and jump ramps (the spill too), half a tile from other solid things, at most 1.5 tiles from the road, and a computer car finishes every layout.
- No other spot's shape overlaps its spill.
- A flat box that fits nowhere is left out.

## Decided by the agent
- It is one of the solid kinds, drawn evenly with the others, so Few, Some and Many keep their counts.
- A layout holds at most one flat box.
- The open end points towards the nearest point of the road's middle when that fits, else the other directions are tried, so the cereal is where cars pass.
- The 1.5 tiles is from the box's middle; the spill may reach farther, or onto the road, narrow roads included.
- A flat box is placed only where all 10 loops are on the table.
- A spill overlaps a shape when a loop, a circle of the loop's radius, does.
- Once one is laid, or when it fits nowhere, another solid kind takes the turn, so the counts hold.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 39 |
| 2 | How big is the flat box? | True size, 8 by 11 in: 1.45 by 2 tiles |
| 3 | What does the spilled cereal do? | Single pieces a racer can push |

## Acceptance scenarios
- **Laid.** Given 200 seeds of Many, then flat boxes appear, at most one a layout, all allowed by the placement rule.
- **Clear.** Given those layouts, then no shape overlaps a spill and no loop lies on the start area.
- **Computer car.** Given every built-in loop with generated layouts over 25 seeds, when a computer car on Hard races, then it finishes.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
