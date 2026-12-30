---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-06: gates in the race

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: drawing and settings
**Guarded:** no

## Outcome
In a race a chequered bar on two posts stands over each gate and a bigger one over the finish line; the car drives under them. The next one has its own colour.

## Out of scope
Gates in track pictures and on builder screens other than Checkpoints, numbers in a race, and sound.

## Contract
Needs: `nextGates` of [[spec-36-02-gate-race]], `gatesOf` and `gateLine` of [[spec-36-01-gate-format]], the files of [[spec-36-05-gate-art]] through `artTexture` of [[spec-35-02-car-from-files]].
Provides: a world's data has `gate: { next, other, finish }` colours; with `?test`, `window.__game.scene()` reports each gate's place and colour name. The Next tile setting, its row in Settings and the tile tint and dim are removed; its stored value is ignored.

## Business rules
- Height is drawn as a lean of (-0.21, -0.45) tile per unit: posts 1.25 high, the bar from 0.92 to 1.28; the finish has posts 1.45 high and its bar from 0.9 to 1.45.
- Posts and bars are above every car, the player's and a flying one excepted: a car in the air is drawn over them. Ground line and shadow are under the cars.
- The next gate is orange and every other blue; the finish is white, and orange when it is next. On a split road the next gate of each way is orange.
- Colours follow the player's race only and change in the step the gate counts.
- No number or word is on a gate.
- Gates are drawn with the scene; a race redraws only their colour changes, holding today's frame rate.

## Decided by the agent
- Orange is `0xffb224`, blue `0x4aa3df`, the finish white.
- Passed and later gates share one colour: the owner asked for two.
- Posts and bars are opaque enough to read and thin enough to see the car under them.
- The open table draws gates the same way.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Numbers and colours? | No numbers in a race; one colour for the next, another for the rest |
| 7 | A banner on the finish? | Yes, bigger, chequered, no number |
| 8 | Next tile setting? | Removed |

## Acceptance scenarios
- **Shown.** Given Short loop in a race, then every gate and the finish banner are drawn, none with a number.
- **Next.** Given the start, then only the first gate is orange; when it counts, only the second is.
- **Finish.** Given every gate counted, then the finish is orange.
- **Under.** Given the car at a gate, then the bar is drawn over it.
- **Setting.** Given Settings, then there is no Next tile row.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
