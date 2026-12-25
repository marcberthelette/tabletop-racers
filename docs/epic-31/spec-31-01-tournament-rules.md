---
type: spec
status: Specified
epic: "31"
updated: 2026-12-25
---
# Spec 31-01: tournament rules

**Status:** Specified — 2026-12-25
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
export const POINTS;        // [10, 8, 6, 5, 4, 3, 2, 1], by finishing place
pointsFor(place)            // place 1..8 -> POINTS[place - 1]; null (did not finish) -> 0

// Standing: { id: string, points: number, places: (number | null)[] }  one place per race run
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
- **Standings order:** more points; then more 1st places, then more 2nd places, and so on; then the better place in the latest race (a finish beats no finish); then the order given to `newStandings`.
- **`addRace`** adds one entry to every `places`. An id that is not in `finishers` gets `null` and 0 points. An id in `finishers` that is not in the standings is ignored.
- **Grid:** with no race run, every order is shuffled with `random`. After that, `standings` puts the leader at the front and `reverse` puts the leader at the back.
- **Draw:** each slot takes a source drawn evenly from those the pool has (`builtIn` and `mine` when not empty, `fresh` when not null), then a track of it that is not yet drawn. When a listed source has none left, it is used again, never giving the same track twice in a row unless the pool holds only one. An empty pool throws.
- **Finishing the computer's cars:** `finishAll` changes nothing about the cars already finished, applies no collision, and orders by finish time, a tie going to the lower index. Cars still racing at `maxSteps` come last, the further one first.
- The same inputs and random values give the same results.

## Decided by the agent
- Points 10, 8, 6, 5, 4, 3, 2, 1: every finisher scores and a win is worth clearly more. 0 for not finishing.
- Ties are broken as above, so there is always one winner.
- The source is drawn first, so a phone with 40 saved tracks does not crowd out the built-in ones.

## Acceptance scenarios
All are unit tests.
- **Points.** Given 4 drivers and 3 finishers, when a race is added, then they get 10, 8 and 6 and the fourth 0.
- **Tie.** Given two drivers on equal points, one with a win, then that one stands first.
- **First grid.** Given fixed random values, then the grid is the shuffle they give, whatever the order choice.
- **Later grid.** Given standings A, B, C, then `standings` gives A, B, C and `reverse` gives C, B, A.
- **Draw.** Given the 8 built-in lap tracks and count 8, then no track repeats; given 2 saved tracks and count 4, then no track comes twice in a row.
- **Places.** Given 3 cars and `places` [3, 0, 1], then each car stands on its place; without `places` the start is today's.
- **Finish all.** Given 3 cars with one finished, when `finishAll` runs, then all three are ordered by time and the finished one is unchanged.

## Definition of done
- [ ] Each scenario passes as a unit test, written first
- [ ] `make check` passes
