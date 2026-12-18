---
type: spec
status: Complete
epic: "10"
updated: 2026-12-18
---
# Spec 10-02: six more loops and a Random choice

**Status:** Complete — 2026-12-13
**Epic:** [[epic-10]]
**Deliverable:** six more built-in lap tracks and a Random choice: the tracks in `src/game/tracks.js` (Egg cup, Butter dish, Jam jar, Toast rack, Cereal bowl, Teapot) and the Random pick in `src/main.js`.
**Pass:** first

## Outcome
The menu offers eight built-in lap tracks instead of two: Short loop, Long loop and six new loops made with the generator, each with its own name. A new "Random" choice races one of those eight, picked at random when Race is pressed, so a player who does not want to choose still gets a known track with its best time and ghost.

## Out of scope
- Generating a new track from the menu: that happens in the builder only (owner answer #2).
- New A to B tracks, and A to B tracks in Random.
- Saved tracks in Random.
- Track pictures in the menu, best times shown in the list, a daily track.
- The menu sliders of [[spec-07-05-sliders]]: this spec works with whichever menu is shipped when it is built.

## Contract
**Provides:** `TRACKS` with eight lap tracks and one A to B, and a Random choice that picks one of the eight when Race is pressed.

**Needs:** [[spec-10-01-generate-laps]] for the generator and [[spec-02-03-race]] for the built-in tracks. Written after the build, from the code as shipped.

## Business rules
- **Six new built-in loops** (owner answer #2): made with the generator of [[spec-10-01-generate-laps]], then kept in the game as fixed tiles, so a later change to the generator never changes them or their best times (A-032). Each passes the Laps check, and no two of the eight lap tracks have the same tiles.
- **They are built-in tracks like the others:** raced from the menu with 1 to 5 laps, with their own best times and ghosts, copied with Copy, never edited or deleted.
- **Random** (owner answer #2): a choice in the menu, among the lap tracks. When Race is pressed it picks one of the eight built-in lap tracks and races it with the chosen laps. The race is a race of that track: its name shows during the race and on the finish screen, and the best time and ghost are that track's.
- **Race again** replays the same track. Back on the menu, Random is still chosen, so the next Race picks again.
- Random picks with chance from the menu (`src/ui/` or `src/main.js`), never in `src/game/`. The rule that chooses from a list takes the random number as an argument.

## Decided by the agent
- **Names**, by length from shortest to longest: "Egg cup", "Butter dish", "Jam jar", "Toast rack", "Cereal bowl", "Teapot". These are breakfast-table things, like the world.
- **Picking the six:** they spread across the generator's range. Two are short (about 16 to 22 tiles), two medium (23 to 31) and two long (32 to 40). Each has a shape that clearly differs from Short loop, Long loop and the others, such as a different number of bays. The seed each came from is written in a comment beside its tiles.
- **Stored as data:** the six go in `src/game/tracks.js` as tile lists, not as seeds turned into tracks at load. Their ids are `egg-cup`, `butter-dish`, `jam-jar`, `toast-rack`, `cereal-bowl` and `teapot`.
- **List order:** Random first, then Short loop, Long loop, the six by length, A to B, then the saved tracks. Short loop stays the choice when the menu first opens.
- **On the menu**, Random reads "Random". Race's second line reads "Random · 3 laps". Edit, Copy and Delete track are disabled while Random is chosen. The table behind the menu shows no track for Random, only the table and the car.
- **No repeat:** Random never picks the track it picked last time during this visit, so two Randoms in a row always differ.
- **Under `?test`:** `window.__game.picked()` reports which track Random picked, and `window.__game.fixPick(n)` fixes the number it picks with.
- **One pick per Race:** a double tap or Enter on Race picks once; the menu hides on the first press and the 300 ms guard stays.
- **Restart** from the pause menu keeps the picked track, like Race again.
- **The pick rule** takes the list, the last pick and a number in [0, 1); a number out of range is clamped, so it always returns a track.
- **The last pick** is kept in memory for this visit only, never saved.
- **Ghost space:** six more tracks means more ghosts sharing the 1 MB limit (A-022); the ones raced longest ago go first, as today. No change.
- **The seeds:** Egg cup 51 (18 tiles), Butter dish 13 (22), Jam jar 43 (26), Toast rack 29 (28), Cereal bowl 30 (32), Teapot 58 (40); picked by eye from seeds 1 to 60 for different shapes.
- **Finish screen:** the picked loop's name is a line under "Finished", for every race started from the menu (nothing for the builder's test drive). The spec asks for the name on the finish screen; the race screen itself has no name line, so none was added there.
- **With the 07-05 sliders,** if they ship first, Random is the first stop of Track name under Loop.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | Epic 10, after spec 10-01 |
| 2 | What is "a random selection"? | Six new named loops made with the generator, next to Short loop and Long loop, and a Random choice that picks one of those eight to race. Generating a new track is done in the builder only. |

Design review, round 1: no question met the decision rule.

## Acceptance scenarios
- **Six valid loops.** Given the built-in tracks, when each new one is checked for laps, then all six pass, and no two of the eight lap tracks have the same tiles.
- **Fixed tiles.** Given the six new tracks, when the game loads, then their tiles are the ones written in `src/game/tracks.js`, whatever the generator does.
- **Menu list.** Given the menu, when it opens, then it lists Random, Short loop, Long loop, Egg cup, Butter dish, Jam jar, Toast rack, Cereal bowl, Teapot and A to B, in that order, with Short loop chosen.
- **Race a new loop.** Given Jam jar chosen with 2 laps, when the player races it and finishes, then a best time and a ghost are kept for Jam jar with 2 laps.
- **Random picks a loop.** Given Random chosen, when the player presses Race, then the race is one of the eight lap tracks, and its name shows on the finish screen.
- **Pick rule.** Given the eight lap tracks, the last pick and a random number, when the rule picks, then it returns one of the eight, never the last pick, and every track except the last pick can come out.
- **Random keeps the track's times.** Given Random picks Teapot with 3 laps, when the player finishes faster than Teapot's best, then Teapot's 3-lap best time and ghost are replaced.
- **Race again.** Given a finished Random race of Toast rack, when the player taps Race again, then the race is Toast rack again.
- **Back to the menu.** Given a finished Random race, when the player taps Menu, then Random is still chosen, and Edit, Copy and Delete track are disabled.

## Definition of done
- [x] Each scenario passes as a test, written first: the tracks and the pick rule in `tests/`, the menu and Random races in `e2e/` on both phones.
- [x] `docs/current/tracks.md` and `docs/current/racing.md` describe the new tracks and Random.
- [x] `make check` passes.
