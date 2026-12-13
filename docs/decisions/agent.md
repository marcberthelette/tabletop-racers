---
type: decisions
updated: 2026-12-13
---
# Agent decisions

One entry per line: `A-N`, date, what, why, how to undo.
- A-001 (2026-12-11): the car is arcade top-down: steering, grip and some slide; brake reverses slowly at rest. Why: Micro Machines feel, simple to tune. Undo: change the handling data and rules in spec-02-02.
- A-002 (2026-12-11): off the road the top speed is 40%; the grid edge is a wall. Why: forgiving on a small screen, no falling off. Undo: change the surface rules.
- A-003 (2026-12-11): laps and runs count only when every path tile is passed in order. Why: no shortcuts, and the path from the track check gives the order for free. Undo: use fewer checkpoints.
- A-004 (2026-12-11): 3 laps by default, 1 to 5 to choose. Undo: change the race menu.
- A-005 (2026-12-11): the grid is at most 12 by 8 and the builder shows all of it. Why: fits a landscape phone with tiles big enough to touch. Undo: change the limit in the track model.
- A-006 (2026-12-11): building is drag from a palette, tap to turn, drag off to remove. Undo: change spec-02-04.
- A-007 (2026-12-11): `start` and `finish` are end pieces with one open edge; `startFinish` is a straight. Why: an A to B track then has clear ends and a loop needs no extra piece. Undo: change the tile edges in spec-02-01.
- A-008 (2026-12-11): keyboard controls (arrows, Z, X) as well as touch. Why: testing and playing on a desktop. Undo: remove the key handler.
- A-009 (2026-12-11): up to 50 saved tracks, names of 1 to 30 characters. Why: phone storage is small and limits keep errors plain. Undo: change the limits.
- A-010 (2026-12-13): screens built from page elements rather than drawn on the canvas, such as the track builder, live in `src/ui/`; tile pictures and colours stay in `src/render/`. Why: touch, text and buttons come free with the page, and PixiJS stays in `src/render/` only. Undo: draw the builder with PixiJS in `src/render/`.
- A-011 (2026-12-13): the rules in `src/game/` run on a fixed clock of 60 steps a second, so the same inputs give the same drive on the same browser engine; the same drive across engines is not required. Why: tests can play a race step by step, and a replay or ghost needs only the inputs. Undo: step the rules by the frame's real time.
- A-012 (2026-12-13): everything saved goes through `src/storage.js`, under keys that start `tabletop-racers:`: best times as whole steps under `best:<track>:<mode>:<laps>`, own tracks under `track:<id>` with a format version; unreadable or broken storage means nothing saved, never an error. Why: one place to change the format, and the game's address shares storage with nothing else. Undo: move the data with a format version bump; never rename keys in place, or players lose their saves.
- A-013 (2026-12-13): worlds and cars are plain data in `src/game/worlds.js` and `src/game/cars.js`, never fetched; only `src/render/` reads their colours; props are placed from a seed made from the track's tiles. Saved tracks carry no world or car until a second one ships, then they get one with a format version bump. Why: a new world or car is data alone, and props do not move between races. Undo: load worlds from files.
- A-014 (2026-12-13): PixiJS runs without its own ticker; `src/render/scene.js` draws from the game's frame loop only when the car's pose or the screen size changed, or a new scene was shown. Why: drawing every frame kept the page's main thread at 100% on still screens, which made the browser tests time out under load (#40) and costs a phone's battery. Undo: start PixiJS with `autoStart: true`.
- A-015 (2026-12-13): the grid edge is the table's edge, not a wall: the car falls off, and comes back at rest in the middle of the road on the last tile passed, the timer running. (replaces the wall half of A-002; its 40% off-road speed stays) Why: owner answers #6 to #8 in epic 03. Undo: put the clamp at the grid edge back in `src/game/drive.js` (spec-03-04).
- A-016 (2026-12-13): settings are saved through `src/storage.js` under `tabletop-racers:settings`, one entry; an unknown value falls back to its default. Why: one place for storage (A-012). Undo: move them with a format version bump.
- A-017 (2026-12-13): "on a PC" means the CSS media query `(pointer: coarse)` does not match when a race starts; settings can override it. Why: no browser reports "PC" directly, and this is the standard check for a touch-first device. Undo: change the check in `src/input/` (spec-03-01).
- A-018 (2026-12-13): browser tests that need a PC set a desktop browser with no touch inside their own test file, rather than adding a Playwright project. Why: the check configuration is the owner's to approve, and two phone projects are enough to run the rest. Undo: add a desktop project to the Playwright configuration, as a guarded change.
- A-019 (2026-12-13): the keyboard drives with W A S D and the arrows, matched by key position, plus Z (gas) and X (brake); Esc or P pauses and resumes; Enter starts the race from the menu; Tab and Enter work the buttons of the menu, pause and finish screens. (replaces A-008) Why: owner answers in spec-03-01. Undo: change the key map in `src/input/controls.js`.
