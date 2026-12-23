---
type: spec
status: Specified
epic: "25"
updated: 2026-12-23
---
# Spec 25-06: generator rules

**Status:** Specified — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** later: changes what Generate makes
**Deliverable:** the pure generator: length and road choices
**Guarded:** no

## Outcome
The rules can make a random lap of a chosen length, on skinny road, wide road or both.

## Out of scope
The panel ([[spec-25-07-generate-options]]). Waypoints, A to B, new shapes. The built-in tracks, which are fixed.

## Contract
Needs: [[spec-25-01-wide-start-format]] gives the wide start.
Provides to [[spec-25-07-generate-options]], in `src/game/generate.js`:
`generateLap(seed, current, { length, road })` with `length` `"small" | "medium" | "long"` and `road` `"skinny" | "wide" | "both"`; left out, `"medium"` and `"both"`. It returns a `Track` as today.
`roadLength(track)`: the length of the middle of the road round a lap, in cells.

## Business rules
- Every result passes the Laps check, fits 12 by 8, is one loop with no spare piece and has one start/finish of either kind.
- Road length: small 14 to 21 cells, medium 22 to 29, long 30 to 40, for every road choice.
- The loop spans at least 6 columns and 4 rows of cells, for all nine choices.
- **Skinny:** straights, curves and `startFinish` only; at least one piece in four a curve.
- **Wide:** `wideStraight`, `wideCurve` and `wideStartFinish` only.
- **Both:** one or two wide stretches making 20% to 60% of the road length, joined to the skinny road by `widen`, `outerTurn` and `innerTurn`; across seeds all three appear, flipped and not.
- The start is in the middle of the longest straight run, never on a joining piece.
- The same seed, current tiles and choices give the same track, and never exactly the current tiles.

## Decided by the agent
- Length is measured along the road, so a wide piece counts for the road it makes, not the cells it covers.
- Speed: under 50 ms a track; the test makes 1,000 seeds of each of the nine choices in under 20 seconds.
- A wide or long track may cover much more of the grid than today's.
- A wide stretch runs from one joining piece to the other, and both count toward the 20% to 60%.
- A straight run is straight pieces of one width in a row, measured in cells; joining pieces and curves end it.
- When the tries run out the next seed is taken, never a loop that breaks a rule.
- `wideStraight` is written at rotation 0 or 90 only. `roadLength` is for valid laps.
- The variety numbers hold for each length. The old generator tests are rewritten; the 20-second limit replaces the 2-second one.
- Browser tests check road length, not a tile count; tests that need a skinny fixture pass `road: "skinny"`.
- Road length is compared with the bands unrounded.
- The wide start is written at rotation 0 or 90, so a generated race runs north or east as today.
- Of equally long straight runs the first found is taken. How often "both" has one stretch or two is left to the random shape, as long as both happen.
- Until [[spec-25-07-generate-options]] lands, Generate gives medium and both with no way to choose, so the game is not published between the two.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | When should Generate use wide pieces? | The player chooses: skinny only, wide only or both |
| 2 | Track size? | The player chooses: small, medium or long |
| 3 | How much of "both" is wide? | One or two wide stretches, the rest skinny |
| 4 | Which pieces? | All, flipped included |
| 5 | Lengths: small 14 to 21, medium 22 to 29, long 30 to 40 cells? | Yes |
| 6 | Still cover at least 6 by 4 cells? | Yes, for all nine choices |

## Acceptance scenarios
- **Always valid.** Given seeds 1 to 1,000 and each of the nine choices, then every track meets the rules above.
- **Same seed.** Given a seed and a choice, then two calls give the same track.
- **Variety.** Given 100 seeds, then at least 90 differ for skinny and both, and at least 20 for wide.
- **Every piece.** Given 1,000 seeds of both, then each joining piece appears flipped and not.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
