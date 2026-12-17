---
type: current
updated: 2026-12-13
---
# The look

What the game looks like today. The rules: [[spec-02-05-breakfast-table]].

- Races happen on a breakfast table: a light oak top with grain that ends at the edge of the grid, with no rim; past it, far below, a dark tiled kitchen floor with the table's soft shadow on it, so the edge reads as a drop ([[spec-03-04-fall-off]]). The track is drawn as dark toy pieces with light raised edges, a seam between pieces and a chequered finish line.
- Crumbs, a spoon and glasses of juice lie on empty cells of the table as flat decoration, beneath the car, never on the road and never off the table, and in the same places every time for the same tiles. The car drives over them; they never slow or stop it. The builder shows the table and pieces with no props, and keeps its rim-coloured grid border.
- The ghost of a best run is the same toy car at 40% opacity with no shadow, drawn above the props and below the player's car.
- **Tyre marks.** While the car slides it leaves two faint dark dashes, one per rear wheel, every second step, from a fixed pool of 200 reused oldest first; each fades from 25% to nothing over 2 seconds of the race's own clock, so pausing freezes them and a new race starts with none. They sit above the track and below the props, the ghost and the car, and never touch the race. The ghost leaves none. The scene redraws every frame while a mark is still fading and not at all once they are gone (A-014). The pool is `src/game/marks.js`.
- The car is a small red toy with a white stripe and a soft shadow. Falling off the table, it spins and shrinks to nothing.
- A world is data in `src/game/worlds.js` (colours, track edge, grip and top speed on and off the road, props and how many); a car is data in `src/game/cars.js` (handling and shape). Its `buttons` entry (glass, rim, icon and held colours, brake and gas) themes the driving and pause buttons, and its `panel` entry (colours, corner radius, shadow) themes the menu card and the dialogs: `src/render/tiles.js` turns it into CSS custom properties, so a later world brings its own panel as data alone. Its `startLights` entry (lit and unlit lamp, board and rim colours) themes the start light board the same way ([[spec-07-08-f1-start-lights]]); a world with none gets red lamps on a dark board. Its `confetti` entry (a list of colours) gives the finish confetti ([[spec-07-09-finish-celebration]]; see [[racing]]). Props are placed by `src/game/props.js`. Only `src/render/` reads the colours.
- The fixed parts are built once when a race or the builder opens and destroyed when the next one opens; each frame only the car and the camera move.
- The scene is drawn only when the picture changes: when the car, the ghost, the board ghost or the camera moves or is switched off, the screen changes size or a new scene is shown. The menu, the builder, the countdown, the pause menu and the finish screen cost no drawing once shown, which saves a phone's battery and keeps the page responsive.
- To see the game on a phone on the same Wi-Fi network: `make start WIFI=1`, then open one of the addresses it prints.
