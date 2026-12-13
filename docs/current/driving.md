---
type: current
updated: 2026-12-13
---
# Driving

What the game does today. The rules: [[spec-02-02-drive]].

- A race puts one toy car on the start line of the chosen track, at rest: see [[racing]].
- On a phone, four on-screen buttons drive it: left and right at bottom left, brake and gas at bottom right, any of them at once. On a PC (when the browser's main pointer is not a touch screen, read as a race starts) the four buttons are hidden, the pause button stays, and the countdown shows "Arrows or WASD to drive · Esc to pause".
- The size of the buttons, and whether they show at all (Auto, Always or Never), are player settings: see [[settings]].
- The keyboard drives on any device: W or ↑ gas, S or ↓ brake, A or ← left, D or → right, plus Z (gas) and X (brake). Keys are matched by where they sit, so ZQSD works on a French keyboard (and on a German one the key labelled Y is gas, not Z). Keys and buttons can be used together. Keys pressed with Ctrl, Alt or Meta are left to the browser. A window that loses focus lets go of every key; it does not pause.
- Only the race screen takes driving keys, so typing a track name works.
- The handling is in `src/game/drive.js` on a fixed 60-steps-per-second clock; the toy car's numbers are data in `src/game/cars.js`. Grip and top speed on and off the road come from the world: on the breakfast table, off the road the top speed is 40% ([[look]]). The edge of the grid is the table's edge, with no wall: when the car's middle goes past it, the car falls ([[spec-03-04-fall-off]]). It spins once and shrinks to nothing in 1 second, controls do nothing, and half a second later it is back at rest in the middle of the road on the last tile it passed, facing the way of the race (off the finish tile before the line, the tile before the finish). The timer runs through it all; lap and tile progress are kept. The rules are in `src/game/race.js` (`FALL_STEPS`, `GONE_STEPS`).
- **Drift.** Holding a turn at speed, the car slides: grip falls as the turn has been held (up to about 0.3 s) and the car is above half its top speed, and at top speed it drops to a quarter of normal (`driftGrip`). Short taps steer as before; letting go ends the slide within half a second; switching from left to right keeps the held turn, and holding both counts as no steering. Sliding tyres scrub speed (`driftDrag`), so a drift lap is never faster than a clean lap. The car counts as sliding past 25° between where it points and where it moves (`SLIDE`, `src/game/drive.js`), and a fall resets the drift. The numbers are car data in `src/game/cars.js`; the first guess is awaiting the owner's drive on a phone. Nothing is counted or boosted.
- The camera follows the car, north up, 4 tiles high, as wide as the phone.
- Landscape only: in portrait the game shows "Turn your phone". Turning to portrait or hiding the tab during a race pauses it on the pause menu.
- With `?test` in the address, `window.__game` gives the browser tests the car's state (with `falling` and `scale`), the number of frames drawn and whether the game is paused and which controls are held.
