---
type: current
updated: 2026-12-12
---
# Driving

What the game does today. The rules: [[spec-02-02-drive]].

- The game opens on the built-in track "Short loop" with one toy car on the start line, at rest. There is no race, timer or menu yet.
- Four on-screen buttons drive it: left and right at bottom left, brake and gas at bottom right, any of them at once. The arrow keys, Z (gas) and X (brake) work too.
- The handling is in `src/game/drive.js` on a fixed 60-steps-per-second clock; the toy car's numbers are data in `src/game/cars.js`. Off the road the top speed is 40%; the edge of the grid is a wall.
- The camera follows the car, north up, 4 tiles high, as wide as the phone.
- Landscape only: in portrait the game pauses and shows "Turn your phone"; a hidden tab pauses too. Coming back shows "Tap to go on" and waits.
- With `?test` in the address, `window.__game` gives the browser tests the car's state, the number of frames drawn and whether the game is paused.
