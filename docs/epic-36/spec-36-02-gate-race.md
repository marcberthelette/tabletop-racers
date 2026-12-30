---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-02: racing through gates

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** rules: the race, the run check and live places in `src/game/`
**Guarded:** yes: architecture (`src/game/` runs on the server)

## Outcome
A race asks for the gates in order and then the finish. Between gates the car may go any way it likes.

## Out of scope
Drawing ([[spec-36-06-gate-drawing]]), editing and sending gates.

## Contract
Needs: [[spec-36-01-gate-format]].
Provides: `createRace`, `checkRun`, `createRemotes` and `progressOf` keep their arguments and count gates. `nextGates(race)` replaces `nextTiles`: the places of the gates the race waits for (two on a split road until one way is passed), or `[]` when the next thing is the finish, the car is falling or the race is over. [[spec-36-06-gate-drawing]] draws from it. `state.next` is the place of the next gate on the main way, or the main way's length when all have counted.

## Business rules
- A gate counts when the middle of the car crosses its line forwards, on the ground or in the air, and only when it is the next one. Backwards, outside a post or out of order it counts nothing.
- A lap (or an A to B run) counts at the line once every gate has counted; otherwise "Missed a checkpoint" shows for 2 seconds.
- No piece is mandatory: jumps, crosses and junctions may be passed by any route that goes through the gates.
- On a split road either way's gates count, apart from each other, and the gates past the join follow once one way's gates have all counted. A way with no gate is passed by any route.
- After a fall the car returns in the lane of the piece just past the last gate counted (the start when none), facing along the road; if that piece is a jump, of the piece just before the gate. Nothing counted is lost.
- `checkRun` accepts every run the race counts, allowing for the rounding of the ghost's positions, and refuses one that misses a gate.
- Computer cars follow the road piece by piece as today, so they pass every gate.
- Place among cars: laps, then gates counted, then how far along the road past the last gate, never beyond the next gate.
- Start grid: the player takes the front when every gate lies between the backmost car and the line.

## Decided by the agent
- The message is "Missed a checkpoint".
- A car in the air counts a gate it flies through, so a jump never loses one.
- `RULES_VERSION` changes if an older phone's run could be refused by these rules.
- The tests of the old waypoint rules are replaced by tests of these, not weakened.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 3 | What must a car do? | Every gate in order, then the finish, any route between, grass included |

## Acceptance scenarios
- **Cut.** Given a track, when the car cuts over the grass between two gates and goes through every gate, then the lap counts.
- **Missed.** Given a gate not passed, when the car crosses the line, then "Missed a checkpoint" shows and no lap counts.
- **Around the post.** Given a car that passes beside a gate, then it does not count.
- **Backwards.** Given a car crossing the next gate the wrong way, then it does not count.
- **Fall.** Given a fall after the second gate, then the car returns just past it.
- **Jump over.** Given a jump between gates driven around on the grass, then the lap counts.
- **Split.** Given a split road, when one way's gates are passed, then the gates past the join follow.
- **Check.** Given recorded runs that use shortcuts, then `checkRun` accepts them, and refuses one that misses a gate.
- **Places.** Given two cars between the same gates, then the one further along the road is ahead.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
