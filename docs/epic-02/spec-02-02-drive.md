---
type: spec
status: Complete
epic: "02"
updated: 2026-12-18
---
# Spec 02-02: drive the car

**Status:** Complete — 2026-12-12
**Epic:** [[epic-02]]
**Pass:** first: it built something not yet shipped.
**Deliverable:** driving the one toy car on a built-in track: the handling in `src/game/drive.js` and `cars.js`, the touch and keyboard controls in `src/input/controls.js`, the camera and the landscape rule.

## Outcome
On a phone held in landscape, the player drives one toy car around a built-in track with left, right, gas and brake, seen from close above. This replaces the starter game.

## Out of scope
Timing, laps, finishing ([[spec-02-03-race]]). The builder. The final look: plain shapes are enough ([[spec-02-05-breakfast-table]]).

## Contract
**Provides:** `createDrive({ track, car, start, world })` (one fixed step of 1/60 s a call; the same inputs give the same drive), `startPose(track, mode)`, `onRoad` and `offTable`, and the car as data (`TOY_CAR` in `src/game/cars.js`). [[spec-02-03-race]] builds the race on it.

**Needs:** [[spec-02-01-tile-track]] for the track and its path. Written after the build, from the code as shipped.

## Business rules
- **Screen:** landscape only. In portrait the game pauses and shows "Turn your phone"; a hidden tab pauses it too. Coming back never resumes by itself: the game stays paused until the player taps to go on. In a race, that is the pause menu of [[spec-02-03-race]].
- **Controls:** four on-screen buttons, each at least 44 by 44 CSS pixels: left and right in the bottom-left corner, brake and gas in the bottom-right, inside the safe area. Any combination can be held at once with several fingers. Keyboard too: left and right arrows steer, up arrow or Z is gas, down arrow or X is brake.
- **Handling (arcade, top-down):** gas accelerates to a top speed and never past it. Letting go coasts down to a stop. Steering turns the car only while it moves, and turns it less at very low speed. Some sideways slide at speed, which grip removes over time. Brake slows the car; held at a stop, it reverses slowly, at no more than a third of top speed.
- **Surface:** the road is the drivable part of each tile, a lane down its middle. Off the road the top speed is 40% of normal. The outer edge of the grid is a wall: the car stops moving into it but can steer away.
- **Camera:** follows the car, north always up, and fills the whole screen with no letterbox: about four tiles from top to bottom, and the width follows the phone's shape, so a wider phone sees a little further to the sides.
- **Start:** the car starts on the start tile, facing the race direction, at rest.
- The car and handling are data (top speed, acceleration, grip, turn rate), so later cars only add data.
- Handling lives in `src/game/`, on the fixed 60-steps-per-second clock: the same inputs always give the same drive on the same phone and browser. The same drive across browser engines (Android Chromium and iPhone WebKit) is not required in this epic.

## Decided by the agent
- The toy car (`src/game/cars.js`), in tiles and seconds: top speed 3, acceleration 3, braking 6, coasting 1.5, turn rate 3 radians a second, grip 8. Reverse is a third of top speed.
- Steering reaches full strength at a third of top speed and fades to nothing at rest.
- The road lane is half a tile wide. Leaving the road at speed slows the car as hard as braking, down to 40%.
- At the grid edge the car stops moving into the wall but keeps its speed, so it can steer away.
- The built-in track for now is "Short loop" (`src/game/tracks.js`): an 8 by 5 rectangle, raced clockwise from the bottom edge.
- The camera shows exactly 4 tiles from top to bottom.
- The buttons are 64 CSS pixel circles, 16 pixels inside the safe area, left and right at bottom left, brake then gas at bottom right.
- A control held through a pause stays held: after the tap, the car goes on with whatever is still pressed.
- Until the race of [[spec-02-03-race]] exists, coming back shows "Tap to go on" over the game.

## Answered by the owner (2026-12-12)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Letterbox or fill the screen while driving? | Fill the screen: about four tiles high, the width follows the phone. The style guide matches |
| 2 | Same drive on every phone and browser, or only on the same one? | Same phone and browser only. Nothing is shared or compared in this epic |
| 3 | Coming back from portrait or a hidden tab: carry on or wait? | Wait: the game stays paused until the player taps to go on (asked in the review of spec 02-03) |

## Acceptance scenarios
- **Top speed.** Given the car at rest, when gas is held for ten seconds, then its speed reaches top speed and never exceeds it.
- **Coast.** Given the car at top speed, when everything is let go, then it slows to a stop without reversing.
- **No turn at rest.** Given the car at rest, when left is held, then its heading does not change.
- **Reverse.** Given the car at rest, when brake is held, then it moves backwards, no faster than a third of top speed.
- **Off road.** Given the car off the road, when gas is held, then its speed stays at or under 40% of top speed.
- **Wall.** Given the car driving at the grid edge, when gas is held, then it stays inside the grid.
- **Replay.** Given the same sequence of inputs twice, when driven, then the car ends in exactly the same place.
- **Phone.** Given the game on a phone in landscape, when gas and right are held, then the car moves and turns clockwise (browser test).
- **Portrait.** Given the game in portrait, when it loads, then it shows "Turn your phone" and the car does not move (browser test).
- **Back to landscape.** Given the game paused in portrait with gas held, when the phone turns back to landscape, then the car stays put until the player taps to go on (browser test).
- **Keyboard.** Given a desktop browser, when the up arrow is held, then the car moves (browser test).

## Definition of done
- [x] Each scenario is a test (unit for handling, browser for screen and controls), written first and seen failing
- [x] The starter game and its tests are gone; the architecture gate still passes
- [x] `make check` passes on both phones
