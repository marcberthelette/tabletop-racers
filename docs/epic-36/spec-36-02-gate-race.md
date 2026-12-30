---
type: spec
status: Built
epic: "36"
updated: 2026-12-30
---
# Spec 36-02: racing through gates

**Status:** Built — the browser tests run with the rest of the epic — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** rules: the race, the run check and live places in `src/game/`
**Guarded:** yes: architecture (`src/game/` runs on the server)
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: high · Size: big

## Outcome
A race asks for the gates in order and then the finish. Between gates the car may go any way it likes.

## Out of scope
Drawing ([[spec-36-06-gate-drawing]]), editing and sending gates.

## Contract
Needs: [[spec-36-01-gate-format]].
Provides:
- `createRace` and `checkRun` keep their arguments and count gates.
- `nextGates(race)`: `{ gates, finish }`. `gates` is the places the race waits for now, ascending; `finish` is true when crossing the line now would count. Both are empty or false while the car falls and once the race is over. [[spec-36-06-gate-drawing]] draws from it. `nextTiles` stays beside it until that spec deletes it with its last caller.
- `state.next` is the place of the next gate on the main way, or the main way's length when none is left; `state.sideNext` the same on a side way.
- `createRemotes(path, topSpeed, sides, course)` and `progressOf(state, tiles, sides, course, car)` gain optional last arguments: `course` is `{ track, mode }`, `car` its `{ x, y }`. `src/live-race.js` and every other caller pass them.
- `GATE_SLACK`, 0.13 tile: how much wider than the race `checkRun` takes a gate, which reaches the tile's edge.

`RULES_VERSION` stays 2, so a phone on an older game still sends its times.

## Business rules
- A gate counts when the middle of the car crosses its line forwards, on the ground or in the air, and only when the race waits for it. Backwards, outside a post or out of order it counts nothing.
- A lap (or an A to B run) counts at the line once every gate the route needs has counted; otherwise "Missed a checkpoint" shows for 2 seconds. The line itself never counts in the air, as today.
- No piece is mandatory: jumps, crosses and junctions may be passed by any route that goes through the gates.
- On a split road each way's gates are counted apart, in order; once all of one way have counted, what follows the join is next. When a way has no gate, the gates of the other are not needed: what follows the join is waited for as well from the start.
- After a fall the car returns in the lane of the piece just past the last gate counted (the start when none), facing along the road. When that piece is a jump or holds the finish line it returns on the piece before, a jump there meaning its far ramp. Nothing counted is lost, and the move to that place counts no gate.
- `checkRun` accepts every run the race counts, allowing for `GATE_SLACK`, the ghost's rounding and its sampling every second step, and refuses one that misses a gate by more.
- Computer cars follow the road piece by piece with a counter of their own, not `state.next`; one knocked past a gate goes back for it.
- Place among cars: laps, then how far along the road, on a split as a share of the way as today, held between the last gate counted and the next.
- Start grid: the player takes the front when every gate lies between the backmost car and the line.

## Decided by the agent
- The message is "Missed a checkpoint".
- A car in the air counts a gate it flies through, so a jump never loses one.
- An unclear crossing in `checkRun` is tried both ways, as unclear tiles are today; a test holds its time on a 10-minute ghost that hovers at gate edges.
- An old run that left the road and came back past a gate beyond the tile's edge is refused; it is rare.
- Live places keep today's rule that a lap counts with half the gates seen, as positions come only 10 times a second.
- The tests of the old waypoint rules are replaced by tests of these, not weakened.
- A car that starts behind the line counts no gate until it has first crossed the line, so no start grid place gets a lap free.
- `state.sideNext` is an index within its own side way, as today; only `nextGates` answers in the places of 36-01. The state may gain a field that says which split it is on.
- Without `course`, `createRemotes` and `progressOf` work piece by piece as today; without `car`, `progressOf` answers the last gate's place. Gate lines are worked out once per track.
- During the countdown `nextGates` answers as at the start. `freeLap` and `startPlace` take the track and mode too.
- The run check of the 10-minute ghost takes at most 1 second.
- Browser tests that read `state.next` as the next tile (junction, cross, jump, next-tile) are updated here.

- A computer car takes a gate 0.25 tile wider than a player's: it runs wide in bends, and its times go on no board.
- Past a gate it has not passed, a computer car goes back two pieces; past the end of an A to B track beside its line, it goes back to cross it.
- A crossing of the line after a gate counted only by the slack is tried both ways, so the check never forces a lap the race did not count.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 3 | What must a car do? | Every gate in order, then the finish, any route between, grass included |
| 13 | May phones on the old game keep sending times? | Yes; the run check takes gates a little wider, the race does not (design review) |
| 17 | Which spec updates the docs on the race rules? | This one; 36-06 adds the drawing (epic review) |

## Acceptance scenarios
- **Cut.** Given a track, when the car cuts over the grass between two gates and goes through every gate, then the lap counts.
- **Missed.** Given a gate not passed, when the car crosses the line, then "Missed a checkpoint" shows and no lap counts.
- **Around the post.** Given a car that passes beside a gate, then it does not count.
- **Backwards.** Given a car crossing the next gate the wrong way, then it does not count.
- **Fall.** Given a fall after the second gate, then the car returns just past it.
- **Jump over.** Given a jump between gates driven around on the grass, then the lap counts.
- **Split.** Given a split road, when one way's gates are passed, then the gates past the join follow.
- **Free way.** Given a split with a gate on one way only, when the car takes either way, then the gate past the join counts.
- **Old phone.** Given a recorded run over every tile that passed beside a post inside the tile, then `checkRun` accepts it, though the race would not count it.
- **Computer.** Given a race with 3 computer cars and collision on, then each passes every gate and finishes.
- **Check.** Given recorded runs that use shortcuts, then `checkRun` accepts them, and refuses one that misses a gate.
- **Places.** Given two cars between the same gates, then the one further along the road is ahead.
- **Back of the grid.** Given a gate between grid place 7 and the line, when that car crosses both, then no lap counts.
- **Two splits.** Given two splits in a row, one with a gate-free way, then the gates of each are asked for correctly.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/racing.md` and `driving.md` describe the gate rules: counting, falls, splits, jumps, the start grid
- [ ] `make check` passes
