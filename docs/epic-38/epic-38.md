---
type: epic
status: Specified
epic: "38"
updated: 2026-12-31
---
# Epic 38: obstacles that hit and look right

**Status:** Specified — 2026-12-31
**Epic review:** done 2026-12-31
**Kind:** Feature

## Goal
The things on the table behave and look like things: a juice cup big enough to matter, spills that look like spilled liquid and stay on the tyres, and jump ramps and gate posts that a car cannot drive through.

## Specs, in build order
1. [[spec-38-05-no-juice]]: the juice spill removed.
2. [[spec-38-01-big-cup]]: a bigger juice cup.
3. [[spec-38-02-solid-ramps-posts]]: jump ramps and gate posts stop a car.
4. [[spec-38-03-spill-art]]: new honey and milk for the Classic theme.
5. [[spec-38-04-spill-tracks]]: tyre tracks after leaving a spill.

## Answered by the owner
The request: the juice cup is too small, the honey and milk spill looks bad and unnatural, add contact to the jump ramp and to the poles of the checkpoints; then, during the design: show mock-ups of the spills before implementation, and add tyre tracks when a car leaves any spill.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | How big is the cup? | 0.4 tile across, on existing tracks too |
| 3 | What happens to times set before? | Kept; a phone updates before it sends new ones |
| 4 | Which spills get a new look? | Honey, milk and juice: irregular edges, stray drops, highlights, thick honey; they act over roughly the same area |
| 5 | Which themes first? | Classic only; the other 10 once the owner likes it |
| 6 | What is contact on a ramp? | Sides and raised end solid, on from the low end only; a slow car may still drop off the lip |
| 7 | Is the juice spill kept? | No, remove it altogether: it is milk with another look. Old juice puddles are no longer drawn or applied; track IDs, best times, boards and listings are kept |
| 8 | Which look for honey and milk? | Honey H6 (lighter and clearer), milk M7 (whiter, narrow edge) |

## Epic review
No findings. The owner answered two questions raised with it:
- [[spec-38-04-spill-tracks]]: track colours stay the same in every theme for now; colours per theme can come with the later art for the other 10.
- [[spec-38-02-solid-ramps-posts]]: stays one spec, though rated big.

## Out of scope
The new spill art in the other 10 themes (later, once Classic is liked), new crumbs or cereal art, contact with the gate's bar, and any change to how much a spill slows or slides a car.
