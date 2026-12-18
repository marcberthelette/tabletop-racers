---
type: spec
status: Complete
epic: "10"
updated: 2026-12-18
---
# Spec 10-01: generate a lap track

**Status:** Complete — 2026-12-13
**Epic:** [[epic-10]]
**Deliverable:** the Generate button in the builder and the generator behind it: `generateLap(seed, current)` in `src/game/generate.js`, seeded through `src/game/rng.js`.
**Pass:** first

## Outcome
In the builder, the player taps Generate and the grid fills with a random lap track that is valid, so Race is enabled at once. Tapping again gives a different track. The player can race it, edit it like any other track, or save it.

## Out of scope
- Generating A to B tracks (owner answer #2).
- A screen to choose the track type when the builder opens (owner answer #2).
- Choosing the size, length or difficulty of the generated track, or a seed the player can type or share.
- Undo, beyond the question asked before tiles are replaced.
- New tile kinds, crossings or junctions.

## Contract
**Provides:** `generateLap(seed, current)`, a valid lap track of 16 to 40 tiles spanning at least 6 columns and 4 rows, the same for the same seed. [[spec-10-02-more-tracks]] uses it to make the built-in loops.

**Needs:** [[spec-02-01-tile-track]] to check the result and [[spec-02-04-builder]] for the screen and its panel style. Written after the build, from the code as shipped.

## Business rules
- **Always valid:** a generated track always passes `checkTrack` for laps ([[tracks]]). The builder never shows a generated track with a problem.
- **Laps only** (owner answer #2): Generate always makes a lap track. In A to B mode it switches the builder to Laps.
- **Pieces:** only `straight`, `curve` and exactly one `startFinish`, inside the 12 by 8 grid. No `start` or `finish` pieces.
- **One loop:** every tile on the grid is part of the one loop. No spare tiles are left over.
- **Pure rules:** the generator lives in `src/game/` and takes the seed as an argument. The same seed always gives the same track. Only `src/ui/` picks the seed.
- **Nothing is lost by accident:** if the grid holds tiles the player placed or changed since the last Generate, Generate first asks "Replace the tiles on the grid?" (Replace / Keep editing). An empty grid, or one that still holds the last generated track unchanged, is replaced without asking.
- **Like any edit:** a generated track is an unsaved change. Leaving asks "Discard changes?", saving works as in [[spec-02-04-builder]] (name, limits, the best-times warning when an edited saved track's tiles change), and Race is the usual test drive.

## Decided by the agent
- **Button:** "Generate", in the builder's actions column under the Laps / A to B row, in the same panel style as Save ([[spec-07-03-builder-style]]), at least 44 CSS pixels tall. It is enabled in both modes.
- **Size:** the loop is between 16 and 40 tiles long and spans at least 6 columns and 4 rows, so it is never a tiny square and never fills the grid with a maze.
- **Variety:** the loop is the outline of a random shape grown on the grid, so it has corners, bays and long straights, not only rectangles. At least one piece in four is a curve.
- **Start/finish:** placed on a straight in the middle of the loop's longest straight run, so the race starts on a straight. The race direction is whatever `checkTrack` reads from that tile.
- **Grid edge:** the loop may run along the grid edge. The car can fall off there, as on any track ([[driving]]).
- **Seed:** the builder draws a new 32-bit seed for each tap with `crypto.getRandomValues`, using the existing seeded generator `mulberry32` in `src/game/rng.js`.
- **No-repeat:** a tap never gives back exactly the tiles already on the grid. The generator takes the current tiles as a second argument and, if the seed would give them back, tries the next seed; so the same seed and the same grid always give the same track.
- **Never hangs:** the generator gives up after 1,000 tries at a seed and keeps the best valid loop it found; the 1,000-seed unit test shows it never needs to.
- **Speed:** generating takes under 50 ms on a mid-range phone (unconfirmed: no test runs on a phone). The test that holds it is a unit test that generates 1,000 seeds in Node in under 2 seconds in total.
- **"Changed since the last Generate":** the tiles are compared with the last generated ones, not a dirty flag, so a tile turned all the way round asks nothing.
- **Double taps:** each tap is one Generate; taps do not stack while the question is open, and the builder's existing 300 ms shut after a dialog keeps a double tap off the grid.
- **From A to B with edited tiles:** the question comes first; Replace switches to Laps and generates, Keep editing leaves the mode and the tiles as they were.
- **Asking again:** a builder that has just opened an existing track counts it as "placed by the player", so Generate asks before replacing it.
- **The loop's shape:** a random rectangle of 5 to 9 by 3 to 5 faces, then up to 40 random adds or removes of a face (kept only when the outline stays one valid loop of the right size), see A-031 in [[agent]]. When none of 1,000 tries has a quarter curves, the loop with the most curves is kept.
- **Under `?test`:** `window.__game` lets a browser test pass a fixed seed to Generate, so e2e runs give the same track each time; the seed is made a whole 32-bit number (`>>> 0`).

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | A new epic: generate a track ([[epic-10]]) |
| 2 | Which track types | Laps only; no choice screen when the builder opens |

Design review, round 1: no question met the decision rule.

## Acceptance scenarios
- **Always valid.** Given seeds 1 to 1,000, when a track is generated from each, then every one passes `checkTrack` for laps, uses only straight, curve and one startFinish, fits the 12 by 8 grid, has no tile off the loop, and is 16 to 40 tiles long.
- **Same seed, same track.** Given a seed, when a track is generated twice from it, then both are identical.
- **Different tracks.** Given 100 different seeds, when tracks are generated, then at least 90 of them are different.
- **Empty grid.** Given New track (an empty grid, Laps), when the player taps Generate, then the grid shows a loop, no problem is listed and Race is enabled.
- **Again.** Given a generated track left as it is, when the player taps Generate again, then a different track replaces it without a question.
- **Edited.** Given a generated track with one tile turned by the player, when they tap Generate, then "Replace the tiles on the grid?" shows. Keep editing leaves the grid as it was, and Replace puts a new track on it.
- **From A to B.** Given the builder in A to B mode, when the player taps Generate, then the mode is Laps and the grid holds a valid loop.
- **Race it.** Given a generated track, when the player taps Race, then a 1-lap test drive starts and comes back to the builder with the same tiles.
- **Save it.** Given a generated track, when the player saves it under a new name, then it is listed in the race menu and races like any saved track.
- **Leave.** Given a generated, unsaved track, when the player taps Menu, then "Discard changes?" shows.

## Definition of done
- [x] Each scenario passes as a test, written first: the generator rules in `tests/`, the builder scenarios in `e2e/` on both phones.
- [x] `docs/current/builder.md` describes Generate.
- [x] `make check` passes.

## Status notes
- 2026-12-18: the owner played the game and confirmed the manual checks are done, the speed of the generator on a phone included.
