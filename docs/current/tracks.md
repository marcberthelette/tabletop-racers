---
type: current
updated: 2026-12-13
---
# Tracks

How a track is checked and stored today. The rules: [[spec-02-01-tile-track]].

- A track is a grid of 1 to 12 columns by 1 to 8 rows, each cell empty or holding one piece: `straight`, `curve`, `startFinish`, `start` or `finish`, turned 0, 90, 180 or 270 degrees clockwise.
- `checkTrack` in `src/game/track.js` says whether a track can be raced as laps or from A to B. It returns the tiles in race order, or every problem with the cell it is about (`null` for the whole track) and a message the builder can show.
- `writeTrack` and `readTrack` turn a track into JSON and back: `{ "version": 1, "cols", "rows", "tiles": [{ "x", "y", "type", "rotation" }] }`. Reading never throws: a bad version, piece, rotation, size or cell comes back as a problem.
- Nine built-in tracks are in `src/game/tracks.js`: "Short loop" and "Long loop" for laps and "A to B" for a run, each laid along a route of moves from its start tile, and six more loops, "Egg cup", "Butter dish", "Jam jar", "Toast rack", "Cereal bowl" and "Teapot" (16 to 40 tiles, shortest first), written out as fixed tiles that were made with the generator ([[spec-10-01-generate-laps]]; the seed of each is in a comment), so a later change to the generator never changes them or their best times. They are raced ([[racing]]). Players build and save their own ([[builder]]).
