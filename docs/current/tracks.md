---
type: current
updated: 2026-12-12
---
# Tracks

How a track is checked and stored today. The rules: [[spec-02-01-tile-track]].

- A track is a grid of 1 to 12 columns by 1 to 8 rows, each cell empty or holding one piece: `straight`, `curve`, `startFinish`, `start` or `finish`, turned 0, 90, 180 or 270 degrees clockwise.
- `checkTrack` in `src/game/track.js` says whether a track can be raced as laps or from A to B. It returns the tiles in race order, or every problem with the cell it is about (`null` for the whole track) and a message the builder can show.
- `writeTrack` and `readTrack` turn a track into JSON and back: `{ "version": 1, "cols", "rows", "tiles": [{ "x", "y", "type", "rotation" }] }`. Reading never throws: a bad version, piece, rotation, size or cell comes back as a problem.
- The one built-in track is "Short loop" in `src/game/tracks.js`. It is drawn and driven ([[driving]]); nothing saves or races a track yet.
