---
type: spec
status: Complete
epic: "02"
updated: 2026-12-18
---
# Spec 02-05: the breakfast table

**Status:** Complete — 2026-12-13
**Epic:** [[epic-02]]
**Deliverable:** the look of the game as data: the breakfast world and the toy car in `src/game/worlds.js` and `src/game/cars.js`, and their drawing in `src/render/`.
**Pass:** first

## Outcome
Races and the builder look like a toy car racing across a breakfast table (the builder without props), and a new world or car can later be added as data alone.

## Out of scope
Other worlds and cars, sound, props that the car can hit, animations beyond the car itself.

## Contract
**Provides:** a world as plain data (colours, track style, off-road speed, props and where they may appear: `BREAKFAST` in `src/game/worlds.js`) and a car as plain data, so a new world or car is data alone. Props are placed by `src/game/rng.js`, seeded from the track's tiles.

**Needs:** [[spec-02-02-drive]] for the car's handling data and [[spec-02-04-builder]] for the builder it draws. Written after the build, from the code as shipped.

## Business rules
- **Drawn in code:** shapes only, no image files.
- **The world:** a wooden table top as the ground; the track drawn like toy track pieces laid on it; decorative props off the track (a cereal bowl, a spoon, a glass of juice, crumbs) that the car drives over or past, never blocked by. Props are flat decoration drawn beneath the car, so they never hide it (owner answer #2).
- **The car:** a small toy car seen from above, with a soft shadow, its body turning with its heading.
- **As data:** a world is data (colours, track style, surface grip on and off the road, props and where they may appear); a car is data (shape, colours and the handling from [[spec-02-02-drive]]). Adding one needs no code change.
- **Props** never sit on the road and are placed the same way every time for the same track. They appear only in races: the builder shows the table and the toy-track tiles, with no props (owner answer #1).
- **Owner's look:** the pull request that builds this stays open until the owner has looked at it on a real phone. `make start` gets an option that serves the game to the owner's Wi-Fi network so a phone can open it (owner answer #3).
- **Speed:** a race keeps 60 frames per second on a mid-range phone; drawing allocates nothing per frame for a track that does not change.
- **Readability:** road, off-road and the car stay clearly distinct, and the on-screen buttons remain visible over every part of the world.

## Decided by the agent
- Props are placed with `src/game/rng.js`, seeded from a hash of the track's tiles: same tiles, same props in either mode; renaming keeps them, changing a tile may move them.
- Props go only on empty cells and on the table beyond the grid; a full grid gets none on the grid. How many comes from the world data.
- The grid edge is drawn as a raised rim, so the car is never stopped by a wall nobody can see.
- The breakfast world keeps the off-road top speed at 40% (A-002), so driving from [[spec-02-02-drive]] does not change.
- Worlds and cars are plain JS data modules under `src/game/`, never fetched at runtime; a unit test checks each for valid values and colours.
- The test-only world and car live in the test folders and never ship. They can be injected only under `?test` through `window.__game`, and no best time is saved for them.
- Saved tracks and best-time keys get no world or car field for now; one is added with a format version bump when a second world or car ships.
- The fixed parts of the scene (table, track, props) are built once when a race or the builder opens and destroyed on leaving, restart, test drive or resize; a browser test checks that 10 restarts leave the object count unchanged.
- No frames-per-second gate in CI, because emulated phones make it flaky: allocation is covered by a test, and 60 frames per second is confirmed by the owner on a real phone.
- All colours come from the world data and are read only by `src/render/`; a unit test checks that road, off-road and the car contrast enough.
- **Breakfast world** (`src/game/worlds.js`):
  - a light oak table (`#c8935a`) with grain lines;
  - a darker wooden rim 0.12 tiles wide round the grid;
  - dark grey toy track (`#40454d`) with light raised edges 0.05 tiles wide, a thin joint between pieces, and a chequered line on start/finish and finish pieces.
- **Props** are made of circles, ellipses and rectangles:
  - kinds: crumbs, a spoon, a glass of juice and a cereal bowl;
  - 6 on empty cells, using only props that fit inside a cell;
  - 8 on the table within 2 tiles of the grid, clear of the rim;
  - the bowl is too big for a cell, so it only goes on the table around the grid.
- **The toy car** is red with a white stripe, dark windows and four black tyres. Its shadow is two soft layers falling down and to the right, the same way whatever the car faces.
- **"Contrast enough"** means WCAG's 3 to 1 for graphics:
  - between road and table;
  - between the car and each of them, through at least one of its parts: the white stripe on the road, the tyres on the table.
- **Drawing:**
  - pieces are filled shapes with square ends, so they meet with no seam;
  - props and the car are drawn 100 times larger and scaled down, so their circles stay round.
- **The builder** uses the world's table and track colours: a table-coloured grid with a rim-coloured border, and the same pieces.
- **The test world** is injected with `window.__game.useWorld(...)`, and the test car with `useCar(...)`, only under `?test`.
- **Phone preview:** `make start WIFI=1` serves the game on port 8080 to the network and prints the addresses a phone can open.

## Answered by the owner (2026-12-12)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should the builder show props? | No: the table and toy-track tiles only; props appear only in races |
| 2 | Can a prop ever hide the car? | Never: props are flat decoration beneath the car, on empty cells only |
| 3 | How does the owner see it on a real phone, and does the pull request wait? | The pull request stays open until the owner has looked; `make start` gets an option to serve to the Wi-Fi network |

## Acceptance scenarios
- **Looks.** Given a race on the breakfast table, when it is shown on a phone, then the table, track, props and car are drawn (browser test: screenshot not blank, props present in the scene).
- **No props on the road.** Given every built-in track, when props are placed, then none overlaps a road tile (unit test).
- **Same props.** Given the same track twice, when props are placed, then they are in the same places (unit test).
- **Builder look.** Given a track open in the builder, when it is shown, then the table and track tiles are drawn and the scene has no props (browser test).
- **Car on top.** Given a race where the car crosses a prop's cell, when it is drawn, then the car is above the prop in the scene (browser test).
- **World as data.** Given a second, test-only world defined only as data, when a race uses it, then it runs with that world's grip and colours and no code changed.
- **Car as data.** Given a second, test-only car with a lower top speed, when gas is held, then it never passes that top speed.

## Definition of done
- [x] Each scenario is a test, written first and seen failing
- [x] The owner has looked at it on a real phone and is happy with the look
- [x] `make check` passes on both phones

## Status notes
- 2026-12-13: the owner reports races on the breakfast table run smoothly on their phone; frames per second not measured.
