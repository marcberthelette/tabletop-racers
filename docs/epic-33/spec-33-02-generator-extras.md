---
type: spec
status: Complete
epic: "33"
updated: 2026-12-27
---
# Spec 33-02: jumps, crosses and junctions in Generate

**Status:** Complete — 2026-12-27
**Epic:** [[epic-33]]
**Pass:** later: changes the shipped Generate
**Deliverable:** the generator rules, with the panel's Extras row
**Guarded:** no

## Status notes
Not tried by a person on a real phone: racing generated tracks with jumps, crosses and split roads. Accepted by the owner when the epic closed, 2026-12-27.

## Outcome
Generate gives laps with jumps, crosses and split roads, on road or on open table, unless the player picks Extras: No.

## Out of scope
Extras on the wide road; extras in a tournament's random tracks; step by step on split roads; new track codes.

## Contract
Needs: the pieces and codes of [[epic-32]]; [[spec-33-01-open-table-view]] shows the result on an open table.
Provides, additive: `generateLap(seed, current, { length, road, extras })`, `extras` false when left out. The result keeps `current.open` and `current.boosts` and has no spots, as today.
The settings entry `tabletop-racers:settings` gains `genExtras` (boolean; missing or unreadable reads as true).

## Business rules
- With `extras` false, the same seed and choices give the same track as before this spec.
- With `extras` true on Skinny or Both, every track holds at least one of: a jump, a cross, a split with its join. On Wide it holds none.
- Every generated track passes the Laps check, so Race is enabled at once, and its code reads back as the same track.
- Extras lie on the narrow road only.
- A cross is passed twice; a split has one join, both ways have at least one piece, and the start/finish is on neither way.
- A road may cross a jump's gap.
- The length band holds for the road of the main way, a cross counted twice.
- A tap never gives back the tiles already on the grid.
- Speed: over 200 seeds of each length and road, a track takes under 100 ms on average and never over 1 s on the CI machine.
- The panel gains **Extras** (Yes, No), remembered as Length and Road are, and fits 568 by 320.

## Decided by the agent
- A track gets one or two kinds of extra, drawn by the seed, at most one of each.
- A jump always has at least one straight cell of road before each ramp.
- A kind that cannot be fitted gives way to another; a shape that fits none is drawn again.
- With Wide picked, the Extras row is dimmed and reads "Narrow road only".
- A generated split turns step by step off, as any junction does today.
- The tournament's random tracks stay plain.
- Built-in tracks do not change.
- The main way's length is measured from the check's `path`.
- The shape rules (a quarter curves, at least 6 by 4 cells, the wide share on Both) apply to the plain loop, before extras are added.
- The speed test for Extras No stays as it is.
- The kinds wanted are drawn once for a seed and held out for over 400 tries before another kind may stand in, so jumps are not crowded out.
- A cross comes from the loop's own shape, two faces touching at a corner; a side way is at most 10 cells.

## Acceptance scenarios
- **Plain.** Given Extras No, when generated with a seed, then the track is the one that seed gives today.
- **Extras.** Given Extras Yes on Skinny or Both, over 200 seeds of each length, then each track is valid and holds at least one extra.
- **All three.** Over those seeds, jumps, crosses and junctions each appear.
- **Wide.** Given Wide and Extras Yes, then no track holds an extra.
- **Open table.** Given Table on, when generated, then the track is an open table.
- **Remembered.** Given Extras No, when the page reloads, then the panel shows it.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[builder]] and [[settings]] in `docs/current/` describe it
- [x] `make check` passes
