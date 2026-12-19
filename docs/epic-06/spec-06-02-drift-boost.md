---
type: spec
status: Complete
epic: "06"
updated: 2026-12-19
---
# Spec 06-02: drift boost

**Status:** Complete — 2026-12-19
**Epic:** [[epic-06]]
**Deliverable:** the boost: the rules in `src/game/drive.js` and car data in `src/game/cars.js`, the `boost` field of the test hook, and the rules version.
**Pass:** later

## Outcome
A long, clean drift pays off. When a slide of about 0.6 seconds or more ends and the car straightens at speed, it gets a burst: for one second its top speed is 25% higher. A drift lap can now be faster than a clean lap, if the drifts are long and well timed. Nothing to press: the boost comes by itself. The flames that show it are [[spec-06-03-boost-flames]], built after this one; until then the boost is felt, not seen.

Today drifting only feels good, and the tyres scrub speed so a drift lap is never faster than a clean one ([[spec-06-01-drift]]). This spec adds the reward that epic 06 left for later.

## Out of scope
- A boost button, a boost meter, a score or a drift counter.
- The flames that show the boost ([[spec-06-03-boost-flames]]), sound, smoke, and any change to the tyre marks.
- Boosts from anything else (pads on the track, pickups).
- Changing the drift itself: when it starts, its grip, its turn rate and its drag stay as they are.
- A second car with other boost numbers: the numbers are car data, so a later car can have its own.
- Opponents, collisions, the ghost's look and the leaderboard's layout.

## Answered by Gandalf
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 06, as spec 06-02 |
| 2 | Can the boost take the car above its top speed? | Yes: 25% above, for a second |
| 3 | A button or automatic? | Automatic after a long slide; no button |
| 4 | A looser check of leaderboard runs? | Yes, and then more: the speed tests go in [[spec-09-07-light-check]] |
| 5 | Which first? | Spec 09-07, then this one |
| 6 | Split the spec in two? | Yes: the rules, car data and rules version here; the flames in [[spec-06-03-boost-flames]] |

## Contract
**Provides:** a drive state `boost` that counts down from 60 steps (+25% top speed) after a slide of at least 36 steps ends above half of top speed, a bump of the rules version, and `boost` in `window.__game`. [[spec-06-03-boost-flames]] draws it.

**Needs:** [[spec-06-01-drift]] for the slide. Written after the build, from the code as shipped.

## Business rules
- **Earning it.** The car counts the steps it has been sliding in a row (past the slide angle of [[spec-06-01-drift]]). When the slide ends with the count at 36 steps (0.6 s) or more, and the car is above half its top speed, the boost starts. A shorter slide earns nothing, and the count starts again from zero after every slide.
- **While it lasts.** The boost lasts 60 steps (1 s). The car's top speed, on the road and off it, is 1.25 times its normal, so the boost is only felt while gas is held; the car speeds up with its normal acceleration. When the boost ends, the car slows to the normal top speed as hard as a brake does, as it does after leaving the road.
- **No stacking.** A new boost earned during one starts the 60 steps again; it never adds time or raises the top speed past 1.25.
- **A fall ends it.** Falling off the table clears the boost and the slide count; the car comes back with neither.
- **Drift still scrubs speed.** The drag of a slide is unchanged, so a long drift costs speed and the boost gives some of it back and more.
- **Same on every device and in every world.** The numbers are car data in `src/game/cars.js`; the rules are in `src/game/drive.js`, pure and on the fixed clock, so the same inputs give the same drive.
- **Ghosts and times.** A ghost holds positions only, so it plays a boosted run as it was driven. Best times and ghosts set before the boost stay valid and stay on the phone and the board.
- **The server check.** None to change. The server no longer tests speed ([[spec-09-07-light-check]], built first), so a boosted run passes by passing every tile in order. If spec 09-07 is not merged when this one is built, stop: the old check would flag every honest boost.
- **Game and server in step.** `RULES_VERSION` goes from 1 to 2. A phone with the old game sends nothing to a server that is on the new rules, and the other way round, as spec 09-02 already says; best times set on the old rules stay on the phone and go up once the versions agree.

## Decided by the agent
- The slide has to last 0.6 s (36 steps) to earn a boost: longer than a flick, shorter than a corner of the long loop, so a normal bend earns it and a tap does not. Gandalf can tune it after driving.
- The boost is +25% top speed for 1 s (60 steps), with no extra kick: the car reaches the boosted speed with its normal acceleration (about a quarter of a second).
- It needs the car above half its top speed when the slide ends, so a slow slide after a stop or a fall earns nothing.
- Chained drifts refresh the boost rather than add to it.
- The boost raises the top speed on and off the road alike; the off-road limit stays 40% of whatever the top speed is.
- `window.__game` (with `?test`) gives the car's `boost` steps left, so the flames of [[spec-06-03-boost-flames]] and the browser tests can read it.
- Names: `boostAfter` (36), `boostSteps` (60) and `boostSpeed` (1.25) in car data; `slideSteps` and `boost` in the drive state.
- "The slide ends" means `sliding` goes from true to false; a slide that never ends before a fall or a stop earns nothing. Reversing, and the `moving < 0.05` case, reset `slideSteps` as `state.slide = 0` does now.
- "Above half top speed" uses the normal top speed, not the boosted one.
- A new race, a restart and leaving the pause menu start with `boost` and `slideSteps` at 0, as a fall does.
- When a boost ends while the car still holds a long slide, that slide earns a new boost only after it ends.
- The "a drift lap can win" test uses a fixed control list on a built-in loop, kept in `tests/`. Built as: a fixed driver (`tests/drifter.js`, hold every wide turn for 70 steps, never brake) on the egg cup finishes more than 5% faster with the boost than without it. No hand-written driver in the tests beats the clean autopilot's lap, so "faster than the clean lap" is for Gandalf to find on a phone and to tune (A-104).
- `docs/current/driving.md` and `docs/current/server.md` are brought up to date, and `docs/decisions/agent.md` gets a line (A-093; the split is A-096).
- The pull request waits for Gandalf's drive on a real phone, as spec 06-01's did (epic 06, answer #5): the boost is felt, not yet seen, until [[spec-06-03-boost-flames]].
- The pull request is `guarded`: `src/game/` runs on the server (owner answer #14), and `RULES_VERSION` changes with it.
- It is built after [[spec-09-07-light-check]], which takes the speed tests out of the server's check (Gandalf's answer, 2026-12-18).

## Acceptance scenarios
- **A long slide earns the boost.** Given the car at top speed on a straight, when a turn is held until it has slid for 36 steps and is then let go until the slide ends, then `boost` is 60 and the top speed limit is 3.75 tiles per second.
- **A short slide earns nothing.** Given the same car, when it slides for 35 steps or less and the slide ends, then `boost` stays 0.
- **A slow slide earns nothing.** Given the car at less than half its top speed, when a slide of 36 steps ends, then `boost` stays 0.
- **The boost speeds the car up.** Given a boost and gas held, when a second passes, then the car's speed rose above 3 and never above 3.75, and went further in that second than 3 tiles.
- **It ends after a second.** Given a boost, when 60 steps have passed, then `boost` is 0 and the speed is back at or under 3 a moment later.
- **No stacking.** Given a boost with 20 steps left, when a second long slide ends, then `boost` is 60 and the speed limit is still 3.75.
- **A fall ends it.** Given a boost, when the car falls off the table, then `boost` is 0 and the car comes back without one.
- **A drift lap can win.** Given a built-in loop, when a run drifts its corners and takes the boosts, then a time shorter than the clean lap's is possible; a fixed list of controls in a unit test sets one that beats the clean lap's time.
- **A boosted run is kept.** Given a boosted run that passes every tile in order, when it is sent, then it is stored and on the board.
- **Versions.** Given a phone on rules 1 and a server on rules 2, when a race ends, then nothing is sent and the finish card offers the update.
- **Old times are kept.** Given a best time and a ghost from before, when the new game starts, then they are still the best and the ghost still plays.
- **The test hook reads it.** Given a boost, when the race runs, then `boost` in `window.__game` counts down from 60 to 0 (browser test).

## Definition of done
- [x] each scenario passes as a test, written first: the rules in `tests/`, the version and the test hook on the phones in `e2e/`
- [x] `docs/current/driving.md` (the boost, and the drift line "Nothing is counted or boosted" and "a drift lap is never faster than a clean lap" changed) and `docs/current/server.md` (the rules version) say what is now true
- [x] `make check` passes (merged with `check`, `iphone` and `guard` green)
- [x] the pull request is labelled `guarded` and waits for Gandalf's drive on a real phone (it was `guarded`, #200; the drive is done)

## Status notes
- 2026-12-19: the owner confirmed the boost drives well on a phone. CI's iPhone run passed when #200 merged.
