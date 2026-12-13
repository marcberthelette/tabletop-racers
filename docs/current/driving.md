---
type: current
updated: 2026-12-13
---
# Driving

What the game does today. The rules: [[spec-02-02-drive]].

- A race puts one toy car on the start line of the chosen track, at rest: see [[racing]].
- Four on-screen buttons drive it: left and right at bottom left, brake and gas at bottom right, any of them at once. The arrow keys, Z (gas) and X (brake) work too.
- The handling is in `src/game/drive.js` on a fixed 60-steps-per-second clock; the toy car's numbers are data in `src/game/cars.js`. Grip and top speed on and off the road come from the world: on the breakfast table, off the road the top speed is 40% ([[look]]). The edge of the grid is a wall.
- The camera follows the car, north up, 4 tiles high, as wide as the phone.
- Landscape only: in portrait the game shows "Turn your phone". Turning to portrait or hiding the tab during a race pauses it on the pause menu.
- With `?test` in the address, `window.__game` gives the browser tests the car's state, the number of frames drawn and whether the game is paused.
