---
type: spec
status: Specified
epic: "16"
updated: 2026-12-19
---
# Spec 16-01: opponents

**Status:** Specified — 2026-12-19
**Epic:** [[epic-16]]
**Pass:** first

## Outcome
A player can choose to race against 1 to 3 computer cars, at Easy, Medium or Hard. The cars drive the track by themselves, lap after lap, with the same handling as the player's car, and the finish screen says what place the player came in.

## Out of scope
Collisions between cars, cars that pass or avoid each other, a live position during the race, cars that slow down or speed up to stay near the player, different levels in one race, names or choice of car for an opponent, opponents in the builder's test drive, opponents' times on any board, keeping an opponent's run, the race going on after the player has finished, sound.

## Business rules
- **Same rules as the player.** An opponent is the toy car on the same physics (`createDrive`, the car's data and the world's surfaces). The computer only chooses the four controls (left, right, gas, brake) each step; it has no extra speed, no shortcut and no grip the player lacks. It counts tiles and laps by the same rules, so it cannot skip a tile, and it falls off the table, spins, shrinks and comes back exactly as the player's car does.
- **It never touches the player's race.** With any number of opponents, the player's time, laps, best time, ghost and the run sent to a board are exactly what they would be with none. Opponents are drawn and counted for the finish place only.
- **Starting.** Opponents wait on the start tile through the countdown and leave at "Go" with the player. Each starts on the road, none ahead of the player's car.
- **The same race looks the same.** The same track, laps, number and level always give the same opponents, step for step: no clock and no `Math.random` (they come in as arguments, as everywhere in `src/game/`). Restart and Race again start them over; a pause freezes them with the race.
- **Levels** differ by how fast the car is driven, how far ahead it looks, and how steadily it steers. A higher level is faster over a lap. Within a race the opponents differ a little from each other (a few percent in speed), so they do not stay on top of each other.
- **Always finishes.** At every level, on every track a race can start on, in either mode, an opponent finishes the race: it never gets stuck, stays off the road for long, or falls off over and over.
- **The place.** The race ends when the player finishes, as today. Place is 1 plus the opponents that finished strictly before the player's finish step. An opponent still racing is behind the player, and one finishing on the same step is behind too. The finish panel shows "1st of 3" (the place, "of", the number of cars) under the time, only when there is at least one opponent. A quit or restarted race has no place.
- **Choosing.** Two settings in [[settings]]: **Opponents** (None, 1, 2 or 3) and **Opponent level** (Easy, Medium or Hard). They are kept in the settings entry across races and reloads, like the other settings. A missing, unreadable or out-of-range value means None and Medium; storage that is off means the same, with no error.
- **With None, nothing changes:** no opponent is made, drawn or counted.
- **Look.** An opponent is the toy car in its own body colour (three different ones), with its shadow, drawn above the ghost and below the player's car. It is never see-through.
- **Local only.** Opponents are made and run on the phone. Nothing about them is saved, sent or counted: no best time, ghost, run, board or account data.
- **Speed:** a race with 3 opponents keeps 60 frames per second on a mid-range phone. The number is held as a cap, because frame time cannot be measured on the cloud emulator ([[racing]], spec 07-09): at most 3 extra cars, each drawn from shapes made once when the race is built, and nothing created each frame.

## Decided by the agent
- **First pass, so the feel is mine to set and the owner's to correct after trying it.** The levels' numbers are a first guess, awaiting a drive on a phone: Easy drives at 70% of the road's top speed, Medium at 85% and Hard at 95%; they look ahead 1.0, 1.5 and 2.0 tiles; their steering wobbles by about 6, 3 and 1 degrees. Each opponent's own speed is 100%, 98% or 96% of its level's, in that order of start slot.
- **Best-practice driver:** each step it aims at a point on the road ahead (the look-ahead distance along the track's path), steers towards it, brakes when the bend ahead is sharper than its speed allows, and otherwise holds gas. No learning, nothing that needs training: plain rules in `src/game/`.
- **No deliberate mistakes.** An Easy opponent is slow and wobbly, not clumsy on purpose; a mistake on top of that is more than a first pass needs.
- **The choice lives in Settings**, as two sliders like the others, not on the menu: the card has no room left (nothing in it scrolls) and the Race button's second line is already cut for long names. Easy to move to the menu later if you want it one tap away.
- **Default None**, so the game is the same for everyone until they turn it on.
- **Most 3 opponents** (4 cars). The road is a narrow lane and nothing yet stops cars from overlapping, so more would only be a pile.
- **The start:** opponents are staggered back along the start tile and a little to the side, within the road, so the cars can be seen; with no collisions they may still overlap. The exact spots are the agent's.
- **Colours:** blue, yellow and green bodies, taken in that order. The player keeps their own look ([[epic-13]]); an opponent is never drawn with a look, so a player who picks a blue, yellow or green look may see a car like their own, and the opponents stay the same fixed colours.
- **Opponents stop where they are** when the player finishes, as the player's car does; they do not drive on under the finish panel.
- **Place ties:** a tie goes to the player.
- **Opponents work in both modes** (loops and A to B), even though A to B is hidden in the menu for now ([[spec-07-07-menu-rework]]).
- **No opponents in the builder's test drive,** like the ghost.
- `window.__game` (under `?test`) reports each opponent's pose and the finish place, so the browser tests can see them.
- **Where it lives:** the driver and the field are pure, in `src/game/` (a new file for the driver: the race and a seeded step in, controls out); `src/render/` only draws the cars; the sliders are in `src/ui/`. Each opponent runs its own race state on the race's steps, so falls, tiles and laps are the player's rules, not copies of them.

## Acceptance scenarios
- **Same physics.** Given an opponent and a player's car given the same controls from the same start, when stepped, then they end in the same place (unit test).
- **The player is untouched.** Given a recorded run of the player's controls, when it is replayed with 0, 1 and 3 opponents, then the time, laps, tile progress and recorded ghost samples are identical (unit test).
- **Every level finishes.** Given each built-in track, each level, and generated tracks (a fixed set of seeds), when an opponent races 3 laps, then it finishes, with no more than one fall, and never stands still for more than 3 seconds after Go (unit test).
- **Levels are ordered.** Given any one track, when each level races a lap, then Easy is at least 8% slower than Medium, and Medium at least 8% slower than Hard (unit test).
- **Repeatable.** Given the same track, laps, number and level, when the race is run twice, then every opponent is in the same place at every step (unit test).
- **They vary.** Given 3 opponents of one level, when 10 seconds have passed since Go, then no two are in the same place (unit test).
- **Start.** Given 3 opponents, when a race starts, then every one is on the road, none ahead of the player's car, and none moves before Go (unit test).
- **Falls and laps are the player's.** Given an opponent that leaves the table, when it falls, then it spins, shrinks, comes back on the last tile it passed and keeps its tile and lap count (unit test).
- **Place.** Given 3 opponents of which 1 finished earlier, 1 finishes on the player's step and 1 has not finished, when the player finishes, then the place is "2nd of 4" (unit test).
- **No place with no opponents.** Given Opponents None, when the player finishes, then the panel shows no place (browser test).
- **Choosing.** Given Opponents 2 and level Hard chosen in Settings, when the game is reloaded, then both are still chosen; given a settings entry with `opponents` 9 and `level` "Impossible", then the choice is None and Medium (unit test).
- **Seen on a phone.** Given Opponents 3, when a race starts, then three more cars in their own colours wait on the line, drive away at Go along the road, and the finish panel shows the player's place (browser test, both phones).
- **Pause and restart.** Given a race with opponents, when it is paused for a while and resumed, then they go on from where they stopped; when it is restarted, then they are back on the line (browser test).
- **Not in a test drive.** Given Opponents 3, when the builder's test drive starts, then no opponent is there (browser test).
- **Nothing extra at None.** Given Opponents None, when a race is run, then no opponent is created or drawn (unit test and browser test).
- **Light on the phone.** Given Opponents 3, when a race runs, then the scene has at most 3 extra cars and creates no new objects per frame (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]], [[driving]] and [[settings]] in `docs/current/` describe the opponents, and `docs/product_overview.md` no longer lists computer opponents as not yet
- [ ] `make check` passes
