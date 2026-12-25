---
type: spec
status: Built
epic: "31"
updated: 2026-12-25
---
# Spec 31-01: tournament rules

**Status:** Built — 2026-12-25; `make check` on both phones is owed to the pull request's CI
**Epic:** [[epic-31]]
**Pass:** first
**Deliverable:** game rules in `src/game/`, pure: no screen, no storage
**Guarded:** no

## Outcome
The rules can score a tournament, order its standings, give each race its starting grid, draw its tracks and say where every computer car finished. Nothing shows on screen yet.

## Out of scope
Screens and stored choices ([[spec-31-02-solo-tournament]]), the lobby ([[spec-31-03-lobby-tournament-server]]).

## Contract
Needs: nothing but what is in `src/game/` today (`createOpponents`, the lap generator, the random values as arguments).

Provides, from `src/game/tournament.js`, to [[spec-31-02-solo-tournament]], [[spec-31-03-lobby-tournament-server]] and [[spec-31-04-lobby-tournament-screens]]:

```js
export const RACE_COUNTS;   // [4, 8]
export const GRID_ORDERS;   // ["reverse", "standings"]
export const POINTS;        // [15, 12, 9, 6, 4, 2, 1, 0]
pointsFor(place, drivers)   // drivers 2..8, place 1..drivers -> POINTS[8 - drivers + place - 1];
                            // null (did not finish) -> 0

// Standing: { id: string, seat: number, points: number, places: (number | null)[] }
//   seat: the index in newStandings' ids; places: one per race run
newStandings(ids)                    // -> Standing[] in the given order, 0 points
addRace(standings, finishers)        // finishers: ids of those who finished, first first
                                     // -> new Standing[], best first
gridFor(standings, order, random)    // -> ids, front to back

// Pool: { builtIn: T[], mine: T[], fresh: null | ((seed: number) => T) }
drawTracks(pool, count, random)      // -> T[] of length count
```

Additive changes to `src/game/opponents.js`:

```js
createOpponents({ ..., places })     // optional number[] of length count: the grid place of each car,
                                     // in states order; used instead of playerPlace
opponents.finishAll(maxSteps)        // steps the cars still racing until each has finished, or maxSteps
                                     // -> car indexes in finishing order, one per car
```

## Business rules
- **Points** come from the last `drivers` values of `POINTS`, so last place scores 0 in any field: with 5 drivers 6, 4, 2, 1, 0. `drivers` is the number in the standings, fixed when the tournament starts: one who leaves or does not finish still counts.
- **Standings order:** more points; then more 1st places, then more 2nd places, and so on; then the better place in the latest race (a finish beats no finish); then the lower `seat`.
- **`addRace`** adds one entry to every `places`. An id that is not in `finishers` gets `null` and 0 points. An id in `finishers` that is not in the standings is ignored.
- **Grid:** with no race run, every order is shuffled with `random`. After that, `standings` puts the leader at the front and `reverse` puts the leader at the back.
- **Draw:** each slot takes a source drawn evenly from those that still have a track not yet drawn (`fresh` always has one when not null), then one of those tracks. Tracks are compared by identity. When every source is used up, all start again, and no track comes twice in a row unless the pool holds only one. `fresh` gets the seed `Math.floor(random() * 2 ** 32)`. An empty pool throws.
- **Finishing the computer's cars:** `finishAll` changes nothing about the cars already finished, applies no collision, takes at most `maxSteps` further steps, and orders by finish time, a tie going to the lower index. Cars still racing after that come last, the further one first, and count as placed there.
- **`places`** throws unless it holds `count` different whole numbers from 0 to 7.
- The same inputs and random values give the same results.

## Decided by the agent
- A racer who does not finish scores 0, even when others did not finish either.
- Ties are broken as above, so there is always one winner.
- The source is drawn first, so a phone with 40 saved tracks does not crowd out the built-in ones.
- Callers pass `finishAll` 36000 steps (10 minutes), and a car still racing then scores by its place.
- Against the computer the player ranks ahead of a car with the same time, as `finishPlace` does today.
- A saved copy of a built-in track is a track of its own in a draw.
- An id that `addRace` ignores takes no place: those after it move up.
- How far a car still racing is: laps, then tiles passed, then how near the next tile it is.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | How are points scored? (2026-12-25) | 15, 12, 9, 6, 4, 2, 1, 0 for 8 racers; with fewer, the last values of that list, so only last place scores nothing |

## Acceptance scenarios
All are unit tests.
- **Points.** Given 8 drivers who all finish, then they get 15, 12, 9, 6, 4, 2, 1 and 0; given 5, then 6, 4, 2, 1 and 0.
- **Did not finish.** Given 5 drivers and 3 finishers, then they get 6, 4 and 2 and the other two 0.
- **Tie.** Given two drivers on equal points, one with a win, then that one stands first; level on everything, the lower seat does.
- **First grid.** Given fixed random values, then the grid is the shuffle they give, whatever the order choice.
- **Later grid.** Given standings A, B, C, then `standings` gives A, B, C and `reverse` gives C, B, A.
- **Draw.** Given the 8 built-in lap tracks and count 8, then no track repeats; given 2 saved tracks and count 4, then no track comes twice in a row; given 1 saved and 8 built-in and count 8, then the saved one comes once.
- **Places.** Given 3 cars and `places` [3, 0, 1], then each car stands on its place; without `places` the start is today's.
- **Finish all.** Given 3 cars with one finished, when `finishAll` runs, then all three are ordered by time and the finished one is unchanged.

## Definition of done
- [x] Each scenario passes as a unit test, written first
- [ ] `make check` passes
