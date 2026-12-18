---
type: spec
status: Complete
epic: "03"
updated: 2026-12-18
---
# Spec 03-04: fall off the table

**Status:** Complete — 2026-12-13
**Epic:** [[epic-03]]
**Deliverable:** the fall off the table edge: the rules in `src/game/race.js` and `worlds.js`, and the spin-and-shrink drawn in `src/render/scene.js`.
**Pass:** later

## Outcome
The breakfast table has no wall round it: drive off its edge and the car spins and shrinks as it drops to the floor, then comes back on the road where you were, and the clock has kept running.

## Out of scope
Holes, ramps or edges inside the table, falling in the builder's test drive being different from a race, a fall counter or a penalty other than time, sound, other worlds, changes to the builder's grid.

## Contract
**Provides:** `FALL_STEPS = 60` and `GONE_STEPS = 30`, `respawnPose(path, mode, next)` (the middle of the lane of the last tile passed, heading to the next), and a race state in which the clock keeps running through the fall.

**Needs:** [[spec-02-02-drive]] for the position, [[spec-02-03-race]] for the path and the clock, and [[spec-02-05-breakfast-table]] for the world's edge. Written after the build, from the code as shipped.

## Business rules
- **The table edge** (owner answer #6) is the edge of the grid, where the wooden rim is drawn today. There is no wall: the car can drive past it.
- On the table but off the road, the car is slowed as today (40% top speed).
- **The fall:** once the car's centre leaves the table, it falls. During the fall the controls do nothing, and the car spins and shrinks until it is gone (about 1 second).
- **The respawn** (owner answer #7): about half a second later, the car is back at rest in the middle of the road on the last tile it passed in order, facing the way of the race. Lap and tile progress are kept, as if it had never left that tile.
- **Falling off the finish tile** (owner answer #16): in an A to B race, a car that falls off the finish tile before crossing the line comes back on the tile before the finish, facing the finish, with the finish tile not yet counted.
- **The cost** (owner answer #8): the race timer keeps running through the fall and the respawn. Nothing else changes: no message, no lost lap.
- The fall happens in game steps like the rest of the race, so the same controls always give the same fall, respawn and time. Pausing during a fall freezes it.
- **The look:** past the table edge the player sees the floor, far below and darker, with the table's edge clearly visible. The rim goes. Props stay on the table, beneath the car, never on the road.
- The builder's test drive falls the same way. Best times already saved are kept.

## Decided by the agent
- Fall: 60 steps (1 s). The car keeps drifting with its movement at the edge, slowing to a stop, while it turns one full turn and its size goes from 100% to 0%. Then 30 steps (0.5 s) with no car, then the respawn.
- The camera keeps following the car during the fall and moves straight to it at the respawn.
- "Middle of the road on the last tile passed": the middle of that tile's lane (the midpoint of the quarter circle on a curve), heading along the lane toward the next tile in the path. At the start of a race and after a lap, that tile is the start or start/finish tile.
- The floor is a plain dark tiled kitchen floor, drawn in code from world data (a new `floor` colour in `src/game/worlds.js`), with a soft dark shadow along the table's edge so the drop reads as height.
- The 8 props that sat on the table around the grid go, because that is now floor; the 6 on empty cells stay. The cereal bowl is too big for a cell, so it no longer appears.
- The fall rule lives in `src/game/` with the drive and the race, and `window.__game` (under `?test`) reports whether the car is falling, so the browser tests can see it.
- Best times already saved are kept. Leaning on the old wall could at most have helped a turn a little (unconfirmed), not enough to wipe every player's records.
- Replaces the wall half of A-002 in `docs/decisions/agent.md` (A-015); the 40% off-road half stays.
- In a lap race, the tile after the last tile of the path is the start/finish tile again.
- Coming back on the start/finish line never counts a lap and never shows "Missed a tile".
- While the car is falling, no tile counts as passed, even though its position keeps moving.
- Restart, Race again, Menu and leaving a test drive mid-fall all clear the fall.
- A fall still going when a message would show changes nothing on screen: no new message.
- The builder's grid keeps its rim (changes to it are out of scope); only races, test drives included, lose it.
- The car comes back with no speed and no slide, its pose set exactly to the lane's middle and heading.
- Falling on purpose gains nothing: the car always comes back on a tile already passed, and pays 1.5 s and a standing start.
- If the car crosses the finish line and leaves the table in the same step, the finish counts.
- The fall starts only when the car's centre is strictly outside the grid (outside 0 to its width, 0 to its height).
- Before the fall starts, a car hanging over the edge is drawn whole, at full size, over the floor.
- The floor reaches far enough to fill the widest phone screen at the camera's 4 tiles high.
- A "Missed a tile" message already showing keeps counting down through a fall.
- Hiding the tab or turning the phone during a fall pauses the race and freezes the fall, as today.
- `window.__game` reports the fall as `falling: true` or `false`.
- Built: the floor is `0x3a3f47` with joints `0x2c3036` every half tile; the table's shadow falls 0.25 tiles onto it in two soft bands; a faint light line marks the top's edge. A unit test holds at least 3 to 1 contrast between table and floor.
- Built: the car's state carries `falling` and `scale` (1 on the table, 0 when gone), and the race counts the steps of a fall in `fall`; the renderer hides the car at scale 0.
- Built: with the table ending at the grid, worlds lose their props around the grid (`offGrid`, `margin`) and the bowl; every prop kind must fit a cell. The props on cells stay where they were.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 6 | Table edge | The grid edge, where the rim is drawn today; the floor shows past it; off the road on the table stays slow |
| 7 | Respawn | The middle of the road on the last tile passed, facing the way of the race, at rest; no progress lost |
| 8 | Cost of a fall | Time only: the timer runs through the fall (about 1 s) and the respawn (about 0.5 s) |
| 16 | In an A to B race, where does a car that falls off the finish tile before the line come back? (review round 1) | On the tile before the finish, facing the finish, with the finish tile not yet counted |

## Acceptance scenarios
- **No wall.** Given the car driving straight at the table edge, when its centre crosses it, then it is falling and has not been stopped at the edge (unit test).
- **Off the road, still on the table.** Given the car off the road inside the grid, when it drives, then its top speed is 40% and it does not fall (unit test).
- **Controls do nothing while falling.** Given a falling car, when gas and steering are held, then its fall is the same as with nothing held (unit test).
- **Spin and shrink.** Given a falling car, when 60 steps pass, then it has turned one full turn and its size is 0 (unit test).
- **Respawn on the road.** Given a car that left the table after passing tile N of the path, when 90 steps have passed since it fell, then it is at rest in the middle of tile N's lane, facing tile N+1 (unit test, on a straight and on a curve).
- **Progress kept.** Given a lap race where the car falls halfway round, when it respawns and completes the lap, then the lap counts and no "Missed a tile" shows (unit test).
- **Off the finish tile.** Given an A to B race where the car falls off the finish tile before the line, when it respawns, then it is on the tile before the finish facing it, and driving on across the line finishes the race (unit test).
- **No double lap.** Given a lap race where the car respawns on the start/finish tile, when it drives on, then no lap is counted for the respawn and no "Missed a tile" shows (unit test).
- **No progress while falling.** Given a falling car whose position crosses a road tile, when the fall ends, then that tile has not been counted (unit test).
- **The clock runs.** Given a fall, when the car respawns, then the race timer has advanced by every step of the fall and respawn (unit test).
- **Same every time.** Given the same controls step by step, when a race with a fall is played twice, then both give the same time (unit test).
- **Seen on a phone.** Given a race on both emulated phones, when the car is driven off the table, then the game reports it falling, then back on the road, and the timer kept running (browser test).
- **The floor.** Given a race, when the camera shows past the table edge, then the floor is drawn there and no rim (browser test: screenshot not blank; scene has a floor and no rim).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[driving]] and [[look]] in `docs/current/` describe the edge, the fall and the floor
- [x] `make check` passes

## Status notes
- 2026-12-18: the owner played the game on real devices and confirmed the manual checks of this spec are done: the fall and the respawn play as described; the note on old best times was a reason for a choice, not behaviour to test.
