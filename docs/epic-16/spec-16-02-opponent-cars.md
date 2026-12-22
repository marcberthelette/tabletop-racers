---
type: spec
status: Specified
epic: "16"
updated: 2026-12-22
---
# Spec 16-02: opponent cars and finish place

**Status:** Specified — 2026-12-22
**Epic:** [[epic-16]]
**Pass:** first
**Deliverable:** frontend: the race screen and finish panel with opponents, from the stored choice

## Outcome
With a choice of opponents stored, a race from the menu has 1 to 3 computer cars on the track, and the finish panel says what place the player came in. There is no control to make the choice yet ([[spec-16-03-opponent-settings]]).

## Out of scope
How the cars drive and how the place is counted ([[spec-16-01-opponents]]), the sliders ([[spec-16-03-opponent-settings]]), names or choice of car for an opponent, tyre marks or boost flames for opponents, opponents in the builder's test drive or in a lobby race, a live position during the race, the race going on after the player has finished, sound.

## Contract
Needs: [[spec-16-01-opponents]] gives, from `src/game/opponents.js`: `OPPONENT_LEVELS`, `MAX_OPPONENTS`, `createOpponents({ track, mode, laps, car, world, count, level })` returning `{ states, controls, step() }` (a pose is `states[i].car`), and `finishPlace(playerTime, states)`.

Provides, for [[spec-16-03-opponent-settings]], two more values in the settings of `createSettings` (`src/storage.js`, entry `tabletop-racers:settings`):

| Key | Type | Values | Default |
| --- | --- | --- | --- |
| `opponents` | number | 0, 1, 2, 3 | 0 |
| `level` | string | `"easy"`, `"medium"`, `"hard"` | `"medium"` |

`get()` returns both, each falling back to its default on its own; `set({ opponents })` and `set({ level })` write them and keep the other values.

A race reads the choice from the settings held in memory (`src/main.js`), not from storage again, so a choice made with storage off reaches the next race.

Test hooks, under `?test`: `window.__game.opponents()` gives `[{ x, y, heading, scale }]`, one per opponent as drawn, in start-slot order, `[]` when there are none; `window.__game.place()` gives the finished race's place, or `null` when there is none to show.

## Business rules
- **Who gets opponents:** a race started from the menu, its Restart and its Race again. Never the builder's test drive or a lobby race.
- **The choice is read when a race starts.** A change while a race is paused takes effect at the next start (Restart, Race again or a new race).
- **With 0, nothing changes:** no opponent is made, drawn or counted.
- **In step with the player.** Opponents are stepped once for each step of the player's race: a pause freezes them, Restart and Race again start them over, and they stop where they are when the player finishes.
- **It never touches the player's race:** time, laps, best time, ghost and the run sent to a board are what they would be with none.
- **The place.** The finish panel shows "1st of 3" (the place, "of", the number of cars, the player's included) under the time, only when the race had at least one opponent. A quit or restarted race has no place.
- **Look.** An opponent is the toy car in its own body colour (three different ones), with its shadow, drawn above the ghosts and below the player's car. It is never see-through.
- **Local only.** Apart from the choice in settings, nothing about a race's opponents or place is saved, sent or counted: no best time, ghost, run, board or account data.
- **Speed:** a race with 3 opponents keeps 60 frames per second on a mid-range phone. The number is held as a cap, because frame time cannot be measured on the cloud emulator ([[racing]], spec 07-09): at most 3 extra cars, each drawn from shapes made once when the race is built, and nothing created each frame.

## Decided by the agent
- **Colours:** blue, yellow and green bodies (`SHADES` in `src/game/cars.js`), taken in that order; every other part is the toy car's. The player keeps their own look ([[epic-13]]); an opponent is never drawn with a look, so a player who picks a blue or green body may see a car like their own. Yellow comes from `SHADES` directly: it is not a body colour a look accepts.
- **A change from the pause menu waits for the next start,** so a race never gains or loses cars under way.
- **The place changes nothing else** on the finish panel: the confetti still follows the new best ([[spec-07-09-finish-celebration]]).
- **Where it lives:** `src/render/` only draws the cars; `src/main.js` makes and steps them.
- **Saving:** `createSettings().set` counts a change of `opponents` or `level` as a change, so it is written.
- **No stale place:** the place line is cleared at every start, since a lobby race reuses the finish panel.
- **Layers:** opponents are under the player's flames, and are added to the scene only when a race has some.
- **A short phone** tightens the finish panel's spacing if the place line pushes the buttons off.

## Acceptance scenarios
Browser tests store the choice in the settings entry before the game loads.
- **Stored choice.** Given a settings entry with `opponents` 2 and `level` "hard", when read, then both are given; given `opponents` 9 and `level` "Impossible", then 0 and "medium"; given a value written with `set`, then it is read back (unit test).
- **Seen on a phone.** Given 3 opponents stored, when a race starts, then three more cars in their own colours wait on the line, and after Go they drive away along the road while the player holds nothing (browser test, both phones).
- **The place.** Given 3 opponents stored, when the player finishes after at least one of them, then the panel shows the place among 4, matching `window.__game.place()` (browser test).
- **No place with no opponents.** Given none stored, when the player finishes, then the panel shows no place and no opponent was made or drawn (browser test).
- **The panel fits.** Given a 640 by 320 phone and 3 opponents, when the player finishes, then the place and both buttons are on screen (browser test).
- **Pause and restart.** Given a race with opponents, when it is paused for a while and resumed, then they go on from where they stopped; when it is restarted, then they are back on the line (browser test).
- **Not in a test drive.** Given 3 opponents stored, when the builder's test drive starts, then no opponent is there (browser test).
- **Light on the phone.** Given 3 opponents, when a race runs, then the scene has 3 extra cars and its object count does not grow from frame to frame (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]] in `docs/current/` describes the opponents and the place, and [[settings]] lists the two keys in its "Kept" entry
- [ ] `make check` passes
