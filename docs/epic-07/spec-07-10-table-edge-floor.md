---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-10: table edge and floor art

**Status:** Complete — 2026-12-17
**Epic:** [[epic-07]]
**Deliverable:** the table's rim and the diner floor below it, drawn in `src/render/tiles.js` and `src/render/scene.js` from the world's colours.
**Pass:** later: it changes how the shipped table looks ([[look]]).

## Outcome
The breakfast table has a visible edge: a rim along the edge of the grid, so a player sees where the table ends before the car falls. Below it, the floor has richer art than today's plain dark tiles: red and cream diner tiles on the diagonal, so the drop reads as a fall to a real kitchen floor.

The approved look (owner, 2026-12-17): the diner floor, red and cream tiles on the diagonal, the plain pattern everywhere with nothing spilled on it, under a light oak rim. A void (empty space below the table) was drawn as eight options and not chosen. The picture is the look, so the build is not `guarded`:

![[spec-07-10-table-edge.png]]

## Out of scope
- Any change to where the car falls, how long the fall takes or what a fall costs ([[spec-03-04-fall-off]]).
- Walls or barriers: the table still has no wall.
- The menu panel, the buttons and the race look (specs 07-01 to 07-04).
- Other worlds' floors: a later world brings its own floor as data.

## Contract
**Provides:** a visible rim and a floor, both read from the world's data; where and how long a fall is does not change.

**Needs:** [[spec-03-04-fall-off]] for the fall and [[spec-02-05-breakfast-table]] for the world's data. Written after the build, from the code as shipped.

## Business rules
- **The edge is drawn, not a wall:** the rim is a line at the grid's border, drawn only. The car still falls when its middle goes past the edge, as today.
- **The rim sits on the table:** the rim is a band whose outer edge is the grid's border, drawn inside the table's top, under the car and the track pieces and over the table's top, so nothing of the car or the track is hidden.
- **The floor is art only:** the floor is drawn below the table and has no effect on driving, grip, fall or time.
- **Colours from the world:** the rim and the floor colours come from the world's data, so a later world brings its own with no code change.
- **Drawn only in render:** nothing in `src/game/` changes; the rule for where the table ends stays as it is.

## Decided by the agent
- The rim is a light oak band about a twentieth of a tile wide, with a soft shadow on the floor under it.
- The floor is red and cream diner tiles on the diagonal, the plain pattern everywhere, with nothing spilled on it (owner, 2026-12-17). The floor tiles are about the size of the grid's tiles, cream and red alternating, with a soft sheen and the table's shadow near the rim.
- The rim and floor are drawn in `src/render/tiles.js` (or a new file beside it) and read the world's colours, kept in the world's data in `src/game/worlds.js`.
- Both are drawn once with the scene (the scene is redrawn only when something changes), not every frame, and the frame rate stays what it is today. The number held: the floor is one drawing of about 1,100 red diamonds on a cream clear colour (so it is faster than the plain floor, measured on the cloud emulator), built when a race or the builder opens, and no frame does any work for it.
- The rim is a light oak band 0.05 of a tile wide with a thin white highlight on its top, in the table's layer; the shadow on the floor is three bands out to half a tile. The rim and floor are in `src/render/scene.js` and read the world's `tableRim` and `floorTiles` (red and cream) data; a world without them keeps the old plain floor and no rim.

## Acceptance scenarios
- **Edge.** Given a race on the breakfast table, when the car is near the edge, then a rim shows along the grid's border.
- **Fall unchanged.** Given the car goes past the edge, when it falls, then the fall and its timing are the same as before this spec (existing fall tests still pass).
- **Floor.** Given the car has fallen past the edge, when the floor shows below, then the floor is the chosen art, a plain repeating pattern with nothing on it, not today's pattern.
- **No effect on driving.** Given the same track and car, when raced before and after this spec, then the times are the same.

## Definition of done
- [x] the owner approved the look in the picture in this spec (2026-12-17)
- [x] each scenario passes as a test, written first (existing fall tests unchanged; a Playwright screenshot check on Android and iPhone)
- [x] `docs/current/look.md` describes the rim and the floor
- [x] `make check` passes
