---
type: spec
status: Complete
epic: "40"
updated: 2027-01-01
---
# Spec 40-02: eight new built-in tracks

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-40]]
**Pass:** later: changes something shipped
**Deliverable:** the track data, and the game racing it
**Guarded:** no

## Outcome
The eight built-in lap tracks are new, each showing one thing the game offers, each with obstacles.

## Out of scope
A to B (hidden today, left as it is), new pieces, the server, the reset.

## Contract
Needs: [[spec-40-01-server-built-ins]] (built-ins are known by id) and [[epic-39]] (the solid objects).
- `TRACKS` in `src/game/tracks.js` keeps its shape `{ id, name, mode, track }`; `track` may now hold items, `open`, `boosts` and `spots`. The game identifies a built-in by `trackId`, not by its code.

| id and name | Concept | Table | Holds |
| --- | --- | --- | --- |
| `short-loop` Short loop | First lap: simple | Small | narrow road, one or two objects |
| `long-loop` Long loop | Speed | Large | long straights, boost pads |
| `egg-cup` Egg cup | Wide road | Medium | wide pieces only |
| `butter-dish` Butter dish | Narrow and wide | Medium | widenings and turns that join the two |
| `jam-jar` Jam jar | Jumps | Medium | at least two jumps, otherwise simple |
| `toast-rack` Toast rack | Crossroads | Medium | at least two crosses |
| `cereal-bowl` Cereal bowl | Split ways | Large | at least one split and join |
| `teapot` Teapot | Everything | Large | open table, spills, all the solid objects, random boosts |

## Business rules
- Every one passes `checkTrack`, and has at least one obstacle (a spot; a boost pad is none).
- Every object passes `spotBar`; no retired spot type.
- A phone that last raced an old built-in shows the new one of the same name.
- A computer car on Hard finishes each, from every place on the grid.
- The tracks are fixed tiles and spots written in the file, never generated at load (A-032), so a later generator change moves nothing.

## Decided by the agent
- The nine names and ids stay; the order in the menu is the table's, easiest first.
- The concepts and table sizes above.
- Each starts from the generator, its seed in a comment, and is edited by hand where the generator cannot give the concept.
- "All the solid objects" is mug, bowl, plate, both boxes and pitcher. In the table, boost pads are `tile.item` and random boosts are `boosts`.
- A track whose row names no obstacle gets one or two.
- Each uses an exact table size, so Short loop grows from 8 by 5 to 8 by 6 and its id says Small.
- `CODES` in `src/main.js` holds `trackId`s, everywhere they are compared or used as keys.
- Tests that rely on today's tracks keep the old layouts as their own data, with the same assertions.
- The eight old codes are one list, `RETIRED_CODES` in `src/game/tracks.js`, used to show the new track of the same name for a last raced or built one (`lastRaced`, `findBuilt`).
- "Has an obstacle" is for the eight lap tracks, not A to B.
- `fixed()` in `src/game/tracks.js` takes each track's table size.
- The pull request shows a picture of each track.
- Short loop holds a mug and a cereal box; Long loop's honey and pads were placed by hand. Toast rack is laid by hand (the generator adds one crossroads at most). A piece's tile may be mirrored, written `"flip"`.
- A time saved under a built-in's id alone (from before track codes) is left where it is for the redrawn tracks, not moved to the new layout.
- Best times and ghosts a phone holds for the old tracks are left where they are, unused. A saved copy of an old track stays the player's own.
- `layersOf` in `src/main.js` compares the whole id, so a player's track on a built-in's road keeps its gates.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | A phone last raced an old built-in: what does the Race screen show? | The new track with the same name |

## Acceptance scenarios
- **Valid.** Given each built-in, then it can be raced, holds what its row says and has an obstacle.
- **Computer car.** Given each built-in, when Hard computer cars race from a full grid, then all finish.
- **Race.** Given a built-in with objects, when finished, then its best time and ghost are kept under its id and shown again.
- **Last raced.** Given a phone that last raced an old built-in, when the Race screen opens, then the new one of that name is chosen.
- **Share.** Given a built-in's share link, when opened, then the game says "You already have <name>".

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
Checked live on 2027-01-01, build 504ddf1:
- The best time and ghost of Short loop came back after a reload, a phone that last raced the old Short loop was shown the new one, and its share link said "You already have Short loop": by the agent, in an emulated Android on the live site.
- The tracks on a real phone: confirmed by the owner.
