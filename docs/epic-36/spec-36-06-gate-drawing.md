---
type: spec
status: Complete
epic: "36"
updated: 2027-01-02
---
# Spec 36-06: gates in the race

**Status:** Complete — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: drawing and settings
**Guarded:** yes: architecture (deletes `nextTiles` from `src/game/`, which the server runs)
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium

## Outcome
In a race a chequered bar on two posts stands over each gate and a bigger one over the finish line; the car drives under them. The next one has its own colour.

## Out of scope
Gates in track pictures and on builder screens other than Checkpoints, numbers in a race, and sound.

## Contract
Needs: `nextGates` (`{ gates, finish }`) of [[spec-36-02-gate-race]], `gatesOf`, `gateLine` and `GATE_MARGIN` of [[spec-36-01-gate-format]], the files of [[spec-36-05-gate-art]] through `artTexture` of [[spec-35-02-car-from-files]].
Provides: a world's data has `gate: { next, other, finish }` colours; with `?test`, `window.__game.scene()` reports `gates: [{ place, colour }]`, `colour` being `next`, `other` or `finish`; the banner's entry also has `finish: true`. The Next tile setting, its row in Settings and the tile tint and dim are removed; its stored value is ignored. This spec deletes `nextTiles`, whose last caller it removes, and `tint`, `tints`, `nextTile` and `nextTiles` from `window.__game`.

## Business rules
- Height is drawn as a lean of (-0.21, -0.45) tile per unit: posts 1.25 high, the bar from 0.92 to 1.28; the finish has posts 1.45 high and its bar from 0.9 to 1.45.
- The finish banner stands over the line itself, at the middle of its piece, across the race direction, its half width the road's plus `GATE_MARGIN`.
- Posts and bars are above every car on the ground, the player's included; a car in the air is drawn over them. Ground line and shadow are under the cars.
- The next gate is orange and every other blue; the finish is white, and orange when `nextGates` says `finish`. Every place in `gates` is orange, so two are on a split road. While the car falls none is.
- Colours follow the player's race only and change in the step the gate counts.
- No number or word is on a gate.
- Gates are drawn with the scene; a race only re-tints them. With a gate on every seam of a Large track, frames drawn in 2 seconds are at least 80% of those with the gates hidden, in the same test run. The test runs on Android only (question 9).

## Decided by the agent
- Orange is `0xffb224`, blue `0x4aa3df`, the finish white.
- Passed and later gates share one colour: the owner asked for two.
- Posts and bars are opaque enough to read and thin enough to see the car under them.
- Where gates overlap, the one lower on the screen is on top. Friends' names stay above them; ghosts pass under.
- A spectator sees no orange gate. An A to B start has no banner.
- A world with no `gate` colours uses the breakfast ones.
- The browser tests of the Next tile setting are replaced by tests of the gates.
- The open table draws gates the same way.
- Tests that use what is removed (junction, cross, settings, helpers and their unit tests) move to `nextGates` and `scene().gates`, keeping their coverage.
- The lean and heights live in one module, which [[spec-36-07-gate-builder]] uses too.
- A scene with no race shows every gate in `other` and the finish white.
- The frame rate test runs at one pixel a point: the test browser draws in software, where the pixels of a dense screen hide the gates' own cost. At two pixels a point it measured about 90% there.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Numbers and colours? | No numbers in a race; one colour for the next, another for the rest |
| 7 | A banner on the finish? | Yes, bigger, chequered, no number |
| 8 | Next tile setting? | Removed |
| 9 | CI's WebKit draws without a graphics chip and loses 13–24% of frames to the gates: check the 5% there? | No, on Android only |
| #570 | Gates cost 11–14% drawing in software, over the 5% limit: what should the limit be? | 20% (2027-01-02) |

## Acceptance scenarios
- **Shown.** Given Short loop in a race, then every gate and the finish banner are drawn, none with a number.
- **Next.** Given the start, then only the first gate is orange; when it counts, only the second is.
- **Finish.** Given every gate counted, then the finish is orange.
- **On the line.** Given a narrow and a wide start/finish, then the banner stands over the painted line.
- **Under.** Given the car at a gate, then the bar is drawn over it; a car in the air is over the bar.
- **Setting.** Given Settings, then there is no Next tile row.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/look.md`, `racing.md` and `settings.md` describe gates
- [x] `make check` passes
