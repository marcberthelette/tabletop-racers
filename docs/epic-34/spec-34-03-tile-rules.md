---
type: spec
status: Complete
epic: "34"
updated: 2026-12-29
---
# Spec 34-03: rules for switched-off tiles and table sizes

**Status:** Complete — 2026-12-29
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: high · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** rules: Generate and Step by step keep to the tiles that are on and the table chosen
**Guarded:** no

## Outcome
A random lap and the step-by-step offer use only the tiles the player left on, on any table size.

## Out of scope
The Tiles screen ([[spec-34-07-tiles-screen]]); obstacles.

## Contract
Needs: `TABLES` of [[spec-34-01-table-size-format]].
Provides:
- `OPTIONAL_PIECES`: `wideStraight`, `wideCurve`, `wideStartFinish`, `widen`, `outerTurn`, `innerTurn`, `jump`, `cross`, `junction`. `straight`, `curve` and `startFinish` cannot be off.
- `generateLap` also takes `off`, a `Set` of `OPTIONAL_PIECES` (other names in it are ignored); `road` and `extras` stay as optional inputs with today's defaults. The table's `cols` and `rows` come from the `current` track, and the lap carries them.
- The builder asks for road `both` with extras. Until [[spec-34-08-generate-screen]], today's panel and its choices work as they do now.
- `lengthsFor(size)`: Small gives `small`, `medium`; Medium and Large give all three.
- `guide` takes `off` and offers none of those pieces.

For [[spec-34-07-tiles-screen]] and [[spec-34-08-generate-screen]].

## Business rules
- A generated lap never holds a piece that is off, always passes the Laps check and fits its table.
- With every optional piece on, a lap on skinny and wide road with one or two extras is asked for.
- When the pieces left cannot make wide stretches, the lap is skinny; a lap is always made.
- Every table size, offered length and set of pieces gives a lap.
- Extras come only from the kinds that are on; with none on, the lap is plain.
- When wide road or extras give no lap within the try limit, the lap is plain skinny road from the same seed, so a search never runs on for ever.
- A length the table does not offer becomes the longest it does; a grid not in `TABLES` is refused.
- `guide` leaves pieces that are off out of its search for a way back too.
- A lap takes under 100 ms on average and under 1 s at worst, on every table.
- Every table size and offered length gives a lap with each of the 512 sets of pieces.
- The same seed and inputs give the same lap. A tournament's random tracks stay plain, Medium and as today, with its Road choice on the Draw screen.

## Answered by the owner
| Question | Answer |
| --- | --- |
| Road and Extras choices? | Removed; the Tiles screen decides |
| Length? | Kept beside table size |

## Decided by the agent
- A lap is wide only in stretches: wide road only is no longer offered, since skinny pieces cannot be off.
- Long is not offered on a Small table.
- The length bands stay: small 14 to 21 cells, medium 22 to 29, long 30 to 40.
- With pieces off and choices that need them, Generate gives up sooner (200 tries, 80 of them holding out), so it stays quick.

## Acceptance scenarios
- **Jump off.** Given Jump off, when 200 seeds are generated, then none holds a jump.
- **Only skinny.** Given every wide piece off, then every lap is skinny.
- **Small table.** Given 8 by 6 and each offered length, then every seed gives a lap inside it.
- **Step by step.** Given Curve ahead with Cross off, then no cross is offered.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the code was written with or ahead of its tests)
- [x] `docs/current/` says how it works now
- [x] `make check` passes
