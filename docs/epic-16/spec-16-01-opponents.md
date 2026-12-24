---
type: spec
status: Complete
epic: "16"
updated: 2026-12-22
---
# Spec 16-01: opponent driver

**Status:** Complete — 2026-12-22
**Epic:** [[epic-16]]
**Pass:** first
**Deliverable:** game rules in `src/game/`, pure: no screen, no storage

## Outcome
The rules can run up to 3 computer cars, at Easy, Medium or Hard, that drive a track by themselves lap after lap with the player's handling, and can say what place a finish time takes among them. Nothing shows on screen yet ([[spec-16-02-opponent-cars]]).

## Out of scope
Drawing, the finish panel and the stored choice ([[spec-16-02-opponent-cars]]), the sliders ([[spec-16-03-opponent-settings]]), collisions between cars, cars that pass or avoid each other, a live position during the race, cars that slow down or speed up to stay near the player, different levels in one race, opponents' times on any board, keeping an opponent's run.

## Contract
Needs: nothing but what is in `src/game/` today (`createRace`, `createDrive`, `startPose`, the car and world data).

Provides, for [[spec-16-02-opponent-cars]], from `src/game/opponents.js`:

```js
/** @type {readonly ["easy", "medium", "hard"]} */
export const OPPONENT_LEVELS;
export const MAX_OPPONENTS = 3;

createOpponents({ track, mode, laps, car, world, count, level })
// track, mode, laps, car, world: the same values the player's createRace is given
// count: 0, 1, 2 or 3
// level: "easy" | "medium" | "hard"
// returns:
// {
//   states: RaceState[],     // `count` long, start-slot order; RaceState as in race.js
//   controls: Controls[],    // `count` long: what each opponent pressed on the last step
//   step(): void,            // one fixed step for every opponent, countdown steps included
// }

finishPlace(playerTime, states) // -> number, 1 to states.length + 1
// playerTime: the player's state.time at their finish; reads only each state's `phase` and `time`
```

- `states`, each state and each `state.car` are the same objects for the whole race, updated in place. A car's pose is `states[i].car` (`x`, `y`, `heading`, `scale`, `falling`).
- The caller calls `step()` once for every step of the player's race, from the first countdown step, and stops when the player's race finishes. A new race is a new `createOpponents`.
- With `count` 0 both arrays are empty and `step()` does nothing.
- A `track` that cannot be raced in `mode` throws, as `createRace` does.

## Business rules
- **Same rules as the player.** An opponent is the given car on the same physics (`createDrive`, the car's data and the world's surfaces), in its own race state (`createRace`). The computer only chooses the four controls (left, right, gas, brake) each step; it has no extra speed, no shortcut and no grip the player lacks. It counts tiles and laps by the same rules, so it cannot skip a tile, and it falls off the table, spins, shrinks and comes back exactly as the player's car does.
- **It never touches the player's race.** Opponents share nothing that changes with the player's race: its time, laps, tile progress and recorded samples are exactly what they would be with none.
- **Starting.** Opponents wait on the start tile through the countdown and leave when it ends, with the player. Each starts on the road, none ahead of the player's car.
- **The same race looks the same.** The same track, laps, count and level always give the same opponents, step for step: no clock and no `Math.random`.
- **Levels** differ by how fast the car is driven, how far ahead it looks, and how steadily it steers. A higher level is faster over a lap. Within a race the opponents differ a little from each other (a few percent in speed), so they do not stay on top of each other.
- **Always finishes.** At every level, on every track a race can start on, in either mode, an opponent finishes the race: it never gets stuck, stays off the road for long, or falls off over and over.
- **A finished opponent** stays where it finished.
- **The place** is 1 plus the opponents that finished strictly before the player's finish step. An opponent still racing is behind the player, and one finishing on the same step is behind too.

## Decided by the agent
- **First pass, so the feel is mine to set and the owner's to correct after trying it.** The levels' numbers are a first guess, awaiting a drive on a phone: Easy drives at 70% of the road's top speed, Medium at 85% and Hard at 95%; as built they aim 0.45, 0.5 and 0.55 tiles ahead (the 1.0, 1.5 and 2.0 first guessed cut across the grass), take bends at 1.1, 1.25 and 1.55 tiles a second, slowing 0.6 tiles before them (one share of top speed for bends ran the faster levels wide, so a higher level was not faster), and their steering wobbles by about 6, 3 and 1 degrees. Each opponent's own speed is 100%, 98% or 96% of its level's, in that order of start slot. The numbers may be tuned to make the scenarios pass.
- **Best-practice driver:** each step it aims at a point on the road ahead (the look-ahead distance along the track's path), steers towards it, brakes when the bend ahead is sharper than its speed allows, and otherwise holds gas. No learning, nothing that needs training.
- **No deliberate mistakes.** An Easy opponent is slow and wobbly, not clumsy on purpose.
- **No seed argument:** the wobble is seeded from the start slot alone.
- **The start:** opponents are staggered back along the start tile and a little to the side, within the road, so the cars can be seen; with no collisions they may still overlap. The exact spots are the agent's.
- **Place ties:** a tie goes to the player.
- **Opponents work in both modes** (loops and A to B), even though A to B is hidden in the menu for now ([[spec-07-07-menu-rework]]).
- **`controls` are all false** before the first step, through the countdown and after an opponent finishes.
- **Bad arguments throw:** a `count` outside 0 to 3 or an unknown `level`.
- **A boost does not raise the driver's target speed,** so it never changes how the levels rank.
- **If two levels come out under 8% apart** on some track, the level speeds are tuned; the 8% stays.
- **A to B start tiles** have road only 0.25 tile behind the middle, so the cars may overlap there.
- **The finishing test also races** a few tight hand-built tracks in both modes, and fails after 3 seconds off the road in a row.

## Acceptance scenarios
All are unit tests.
- **Same physics.** Given one opponent, when a player's race put at the same start pose is stepped with the opponent's `controls` of each step, then both cars are in the same place at every step.
- **The player is untouched.** Given a recorded run of the player's controls, when it is replayed with 0, 1 and 3 opponents stepped beside it, then the time, laps, tile progress and recorded ghost samples are identical.
- **Every level finishes.** Given each built-in track, each level, and generated tracks (a fixed set of seeds), when an opponent races 3 laps, then it finishes, with no more than one fall, and never stands still for more than 3 seconds after the countdown.
- **Levels are ordered.** Given any one of those tracks, when the first opponent of each level races a lap, then Easy's time is at least 8% longer than Medium's, and Medium's at least 8% longer than Hard's.
- **Repeatable.** Given the same track, laps, count and level, when the race is run twice, then every opponent is in the same place at every step.
- **They vary.** Given 3 opponents of one level, when 10 seconds have passed since the countdown, then no two are in the same place.
- **Start.** Given 3 opponents, then every one is on the road, none ahead of the player's start, and none has moved when the countdown ends.
- **Falls and laps are the player's.** Given an opponent put off the table, when stepped, then it spins, shrinks, comes back on the last tile it passed and keeps its tile and lap count.
- **Place.** Given three states of which one finished at an earlier time, one at the player's time and one is racing, then `finishPlace` gives 2.
- **Nothing at count 0.** Given count 0, then `states` and `controls` are empty and `finishPlace` gives 1.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[driving]] in `docs/current/` says how the computer drives
- [x] `make check` passes
