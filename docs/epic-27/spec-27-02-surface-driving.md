---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-02: driving on surfaces

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** rules: honey, milk, juice and crumbs in the driving rules
**Guarded:** no

## Outcome
A car on honey or crumbs goes slower, and on milk or juice it slides.

## Out of scope
Cups and cereal ([[spec-27-03-objects]]) and drawing.

## Contract
Needs: `item` on a tile from [[spec-27-01-surface-format]].
Provides: `createDrive`, `createRace` and the computer's cars feel the item of the piece under the car, with no new argument. `surfaceUnder(track, x, y)` gives the item's name or null, for drawing and tests.

## Business rules
- An item acts only while the car's middle is on that piece's road; off the road is unchanged.
- The same inputs give the same race.
- No surface raises a top speed, so the server's check of a run ([[spec-09-07-light-check]]) holds unchanged.

## Decided by the agent
- Honey: top speed 55%, reached by braking down over about a third of a second, not at once.
- Milk and juice: grip 35%. They drive the same and look different.
- Crumbs: top speed 80%.
- A boost still runs on a surface, at the same share of its speed.
- The numbers are data beside the world's surfaces, to retune after driving.
- Computer cars are affected and do not avoid spills.
- `surfaceUnder` answers only the four surface names, else null.
- Honey slows a car at about 4 tiles/s²; crumbs use the normal braking rate.
- A drift boost is earned on milk and juice as on a clean road.
- A Hard car that cannot finish on all milk slows on slippery pieces.
- The Computer scenario takes each surface in turn on every piece that can hold one; `docs/current/driving.md` gets the rules.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | What do milk and juice do? | Both slippery; honey slows, crumbs slow a little |

## Acceptance scenarios
- **Honey.** Given a car at top speed, when it has been on honey for a second, then it does at most 55%.
- **Slide.** Given the same turn on milk and on a clean road, then the car slides further on milk.
- **Off road.** Given a car off the road beside a honey piece, then it drives as off any road.
- **Computer.** Given each built-in loop with every item on every piece in turn, when a Hard car races, then it finishes.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
