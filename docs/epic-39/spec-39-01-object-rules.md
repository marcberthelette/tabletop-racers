---
type: spec
status: Specified
epic: "39"
updated: 2026-12-31
---
# Spec 39-01: solid objects, the rules

**Status:** Specified — 2026-12-31
**Epic:** [[epic-39]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the game rules for four solid objects
**Guarded:** no

## Outcome
A track can hold a mug, a bowl, a plate and a cereal box that stop a car, and computer cars go round them.

## Out of scope
Their drawings, the builder's buttons, Generate obstacles, objects that move when hit, and turning a box to any other angle.

## Contract
Provides: [[spec-39-02-object-art]], [[spec-39-03-object-builder]] and [[spec-39-04-object-generator]] build on this.

| Type | Kind | Shape in tiles | Real size |
| --- | --- | --- | --- |
| `mug` | `mug` | circle, radius 0.3 | 3.3 in across |
| `bowl` | `bowl` | circle, radius 0.55 | 6 in across |
| `plate` | `plate` | circle, radius 0.95 | 10.5 in across |
| `box-across` | `box` | rectangle 1.45 wide, 0.45 deep | 8 by 2.5 in |
| `box-down` | `box` | rectangle 0.45 wide, 1.45 deep | 8 by 2.5 in |

- The five types are appended to `SPOT_TYPES` in this order, so no index moves. A spot stays `{ type, x, y }`, its point the middle of the shape, in the `P1` section as today. **Additive:** every string written today reads the same; an older game answers `newer` to a new type, as the format already does.
- The lobby's surfaces level (`itemsLevel`, `hello.surfaces`) gets 5: a track with any of the five types needs it. Additive: an older phone is not offered such a track.
- One function tells whether a spot may lie where it is (`line`, `road` or yes), for the builder and the generator. The pitcher uses it too.

## Business rules
- A solid object never moves; a car bounces off it as off the pitcher today, with no extra speed loss. A car in the air or falling touches nothing, and one already overlapping is not stopped until clear.
- No solid object's shape reaches more than 0.05 tile past the middle of any road, so half a road always stays.
- No solid object's shape reaches a start, finish or start/finish piece.
- An object may overhang the table's rim; its middle stays on the table.
- Gate posts and ramp sides give way to an object as they do to a cup today.
- Computer cars steer round each object by its own size, and pass objects with no room between them as one.
- The 40-spot limit counts objects. Each new type is read with the same range checks as today's.
- The server is updated before the game is published.

## Decided by the agent
- The mug is the only size of its kind, and so are the bowl and the plate.
- The box lies across or down; no other angle.
- `RULES_VERSION` does not change: no existing track drives differently.
- A mug's handle is drawing only.
- A track crowded by hand can still stop computer cars, as with pitchers today; Generate's layouts never do.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Can players place the objects, or do they only appear automatically? | Both |
| 2 | Scale | Everything at true scale: the car is 1.75 in, so 1 tile is 5.5 in |

## Acceptance scenarios
- **Solid.** Given each object beside a road, when a car drives into it, then it bounces off at the edge of its shape.
- **Road kept.** Given any object, when its shape would pass the road's middle by more than 0.05 tile, then the function answers `road`.
- **Format.** Given a track with each new type, when written and read, then it is the same track with the same ID; a string written before reads as before.
- **Old phone.** Given a lobby member on level 4, when the track has a new object, then the track is refused as other new items are.
- **Computer car.** Given each object partly on the road of each built-in loop, when a computer car on Hard races, then it finishes.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says what changed
- [ ] `make check` passes
