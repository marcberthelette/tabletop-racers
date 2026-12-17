---
type: spec
status: Specified
epic: "07"
updated: 2026-12-17
---
# Spec 07-10: table edge and floor art

**Status:** Specified — 2026-12-17
**Epic:** [[epic-07]]
**Pass:** later: it changes how the shipped table looks ([[look]]).

## Outcome
The breakfast table has a visible edge: a rim along the edge of the grid, so a player sees where the table ends before the car falls. Below it, the kitchen floor has richer art than today's plain dark tiles, with a few spilled things lying on it, so the drop reads as falling to a real kitchen floor.

The rim and shadow look is proposed. The owner found the first floor (two-tone dark tiles) too basic (2026-12-17), so two richer floors are drawn, A and B, against today's; the owner picks one, or asks for changes. The picture is the look once approved, so the build is not `guarded`:

![[spec-07-10-table-edge.png]]

## Out of scope
- Any change to where the car falls, how long the fall takes or what a fall costs ([[spec-03-04-fall-off]]).
- Walls or barriers: the table still has no wall.
- The menu panel, the buttons and the race look (specs 07-01 to 07-04).
- Other worlds' floors: a later world brings its own floor as data.

## Business rules
- **The edge is drawn, not a wall:** the rim is a line at the grid's border, drawn only. The car still falls when its middle goes past the edge, as today.
- **The rim sits on the table:** the rim is a band whose outer edge is the grid's border, drawn inside the table's top, under the car and the track pieces and over the table's top, so nothing of the car or the track is hidden.
- **The floor is art only:** the floor is drawn below the table and has no effect on driving, grip, fall or time.
- **Colours from the world:** the rim and the floor colours come from the world's data, so a later world brings its own with no code change.
- **Drawn only in render:** nothing in `src/game/` changes; the rule for where the table ends stays as it is.

## Decided by the agent
- The rim is a light oak band about a twentieth of a tile wide, with a soft shadow on the floor under it.
- The floor is one of the two pictured: A, red and cream diner tiles on the diagonal with a spilled breakfast (a spoon, a milk puddle, cereal rings, crumbs); or B, patterned blue and cream tiles with a woven rug and a fallen cereal bowl. The owner chooses; until then neither is built.
- The things lying on the floor are fixed drawings: nothing can touch them and they do not change from race to race.
- The rim and floor are drawn in `src/render/tiles.js` (or a new file beside it) and read the world's colours, kept in the world's data in `src/game/worlds.js`.
- Both are drawn once into a cached layer, not every frame, and the frame rate stays what it is today (a number a test holds, set at build).

## Acceptance scenarios
- **Edge.** Given a race on the breakfast table, when the car is near the edge, then a rim shows along the grid's border.
- **Fall unchanged.** Given the car goes past the edge, when it falls, then the fall and its timing are the same as before this spec (existing fall tests still pass).
- **Floor.** Given the car has fallen past the edge, when the floor shows below, then the floor is the chosen art, with its things on it, not the plain pattern.
- **No effect on driving.** Given the same track and car, when raced before and after this spec, then the times are the same.

## Definition of done
- [ ] the owner picks floor A or B in the picture in this spec
- [ ] each scenario passes as a test, written first (existing fall tests unchanged; a Playwright screenshot check on Android and iPhone)
- [ ] `docs/current/look.md` describes the rim and the floor
- [ ] `make check` passes
