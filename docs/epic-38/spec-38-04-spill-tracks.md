---
type: spec
status: Specified
epic: "38"
updated: 2026-12-31
---
# Spec 38-04: tyre tracks from spills

**Status:** Specified — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-38]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the race's drawing of tracks
**Guarded:** no

## Outcome
A car driving out of honey, milk or crumbs leaves two tyre tracks in the spill's colour for a moment, fading away.

## Out of scope
Any effect on driving, tracks inside the spill, tracks of computer cars, friends' cars and ghosts, and tracks in the builder or track pictures.

## Contract
Stands alone. Takes the spills under a point (`surfaceUnder`, `src/game/drive.js`). Gives nothing; no data is stored or sent.

## Business rules
- Tracks are laid from the moment the car's middle leaves a spill, for 1.5 seconds, under the rear wheels.
- Each mark fades to nothing over 3 seconds of the race's clock: a pause freezes it, a restart and a new race start clean.
- None in the air. A fall ends the laying.
- Entering a spill ends the laying; leaving it starts again in that spill's colour.
- Tracks never change driving or times, and the drift marks stay as they are.

## Decided by the agent
- Colours: honey amber, milk white, crumbs brown, the same in every theme; named constants beside the spills' numbers.
- A new mark starts at 85% strength.
- The player's car only, as with drift marks.
- Where spills overlap, laying starts once the car is clear of all of them, in the last one's colour.
- The 1.5 seconds keep counting in the air; a spill flown over changes nothing.
- A fall forgets the spill, so nothing is laid on coming back.
- A stopped car lays nothing; reversing lays as driving does. The builder's test drive shows tracks.
- The same dashes and spacing as drift marks, reusing `src/game/marks.js`, with a pool of 200.
- Marks show over the road, the table and other spills, under the cars, and keep their own fixed pool so drift marks are not used up.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Same track colours in every theme, though some themes colour their spills otherwise? | Yes, for now |

## Acceptance scenarios
- **Leave.** Given a car that drives out of honey, when it goes on, then amber tracks follow it.
- **End.** Given 1.5 seconds since it left, then no new marks are laid, and after 3 more seconds none show.
- **Each kind.** Given milk and crumbs, then the tracks take that colour.
- **Pause.** Given tracks showing, when paused, then they do not fade.
- **Jump.** Given a car in the air with spill on its tyres, then it lays nothing until it lands.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/look.md` updated
- [ ] `make check` passes
