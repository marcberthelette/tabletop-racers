---
type: spec
status: Specified
epic: "39"
updated: 2026-12-31
---
# Spec 39-09: Generate obstacles lays the flat box

**Status:** Specified — 2026-12-31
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
- The open end points towards the road when that fits, so the cereal is where cars pass.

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
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says what changed
- [ ] `make check` passes
