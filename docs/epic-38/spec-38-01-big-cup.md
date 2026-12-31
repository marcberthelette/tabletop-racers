---
type: spec
status: Complete
epic: "38"
updated: 2026-12-31
---
# Spec 38-01: bigger juice cup

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-38]]
**Pass:** later: changes something shipped
**Deliverable:** the juice cup's size: its rule and its art
**Guarded:** no

## Outcome
The juice cup on a track is 0.4 tile across, about 1¼ car lengths, instead of 0.24, on new and existing tracks.

## Out of scope
The decorative juice glass lying off the track, new cup artwork (today's is drawn bigger), and any other item's size.

## Contract
Stands alone. Provides: the cup's circle in `SPOT_TYPES` and `CUP_RADIUS` become 0.2. `cup.svg` of all 11 themes keeps its name; its view box becomes `-0.34 -0.34 0.68 0.68` (width and height 174.08) with every shape scaled by 5/3. `RULES_VERSION` goes up by one (additive for stored data: track codes, times and ghosts are read as before).

## Business rules
- Drawn size and solid size are the same, in every theme, in the race, the builder and track pictures.
- Stored best times, ghosts and leaderboard entries are kept.
- Two cups half a tile apart block the gap between them.
- A cup still does nothing on a start or finish piece, and is not solid for a car already overlapping it until that car is clear.
- The server is updated before the game is published (`make server`, then `make publish`).

## Decided by the agent
- Radius 0.2 tile, held once: `SPOT_TYPES` and `CUP_RADIUS` share the number.
- Bounce stays as today's.
- The obstacle generator keeps its distance of a cup from a narrow road's middle (0.25), which still leaves room to pass.
- Computer cars steer round the bigger cup by the existing rule, onto the grass when they must.
- "0.4 across" is the cup's body; the straw and shadow scale with it.
- Each drawing is scaled once from the committed original, and a test checks the body's size as well as the view box.
- Tests that expect the old size are changed to the new one.
- Live races between old and new versions, and old open tabs, are left as they are.
- A computer car that sticks between cups half a tile apart has its steering fixed: cups abreast with no room between them are passed as one. Going round a wide pair it may brush the outer cup.
- Themes' cup bodies differ today, so each is scaled by the same 5/3, strokes and shadow offsets included; only Classic's body is exactly 0.4 across.
- The `spots.js` comment that a shipped shape never changes is reworded to name the cup.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Cups half a tile apart can be driven between today and not when bigger: accept? | Yes, with no new builder check |

## Acceptance scenarios
- **Hit.** Given a cup at a point, when a car drives past with its side 0.19 tile from the point, then it bounces off.
- **Clear.** Given the same, when it passes with its side 0.21 tile away, then nothing happens.
- **Same size drawn.** Given any theme, when a cup is shown, then it is 0.4 tile across.
- **Computer car.** Given a cup on the middle of the road, when a computer car races, then it goes round and finishes.
- **Cups side by side.** Given two cups half a tile apart, when a computer car races, then it finishes.
- **Old rules.** Given a phone on the previous rules version, when it sends a time, then it is refused and offered the update, as today.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/driving.md` and `docs/current/look.md` say the new size, and `server.md` the new rules version
- [x] `make check` passes
