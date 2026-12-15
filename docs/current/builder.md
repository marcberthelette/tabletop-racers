---
type: current
updated: 2026-12-13
---
# Track builder

What the game does today. The rules: [[spec-02-04-builder]].

- From the menu, New track opens an empty 12 by 8 grid; Edit opens a saved track; Copy saves a copy of any track, built-in or saved, and opens it.
- The grid shows the world's table and toy-track pieces, with no props ([[look]]). The palette on the left holds straight, curve, start/finish, start and finish. Drag one onto a cell to place it (it replaces what was there); tap a placed tile to turn it 90 degrees clockwise; drag it to another cell to move it, or off the grid to remove it.
- The palette and the actions (Menu, Laps / A to B as one joined row, Generate, Save, Race) sit on the world's cream panels beside the grid, which keeps its table look; on 568 by 320 the cells are about 30 pixels, on other phones they shrink only by the panels' padding. Save and "Discard changes?" are panels over a 30% dim, the builder behind them is shut (and stays so 300 ms after, so a double tap reaches no tile). Problem messages under the grid are yellow.
- After every change the track is checked for the chosen mode (Laps or A to B): problem cells are outlined in red and the messages show under the grid. Race (the same red "▶ Race" button as on the menu) is enabled only when the track is valid; it is a test drive of the current tiles, 1 lap or the A to B run, with no best time, and comes back to the builder with the edits kept.
- Generate ([[spec-10-01-generate-laps]]) fills the grid with a random lap track: one loop of straights and curves with one start/finish in the middle of its longest straight run, 16 to 40 tiles, at least 6 columns by 4 rows, at least one piece in four a curve. It always passes the Laps check, so Race is enabled at once, and a tap never gives back the tiles already there. In A to B mode it switches to Laps. If the player placed or changed tiles since the last Generate, or opened a saved track, it first asks "Replace the tiles on the grid?" (Replace / Keep editing); an empty grid or an untouched generated track is replaced without asking. A generated track is an unsaved change like any edit. The rules are `src/game/generate.js` (the same seed gives the same track); the builder draws the seed.
- Save asks for a name (1 to 30 characters, unique ignoring case and outer spaces, and not a built-in track's). Unfinished tracks save too. After a save, Menu shows that track selected. Leaving with unsaved changes asks "Discard changes?".
- Saving changed tiles clears that track's best times, after a warning; renaming keeps them. Up to 50 tracks.
- **Saved tracks live only in this browser on this phone.** They are not sent anywhere and there is no backup, so the browser may clear them, as iPhone Safari may after about 7 days without a visit (unconfirmed). Accepted for now (owner answer #10); revisit with sharing or export.
- Storage goes through `src/storage.js`, one entry per track under `tabletop-racers:track:`. An entry that cannot be read is skipped and reported once per load with "Delete it"; one written by a newer version says "Saved by a newer version: reload" and is never deleted or saved over. When storage is off or full, Save says "Could not save on this phone" and keeps the edits.
- The builder is page elements (`src/ui/builder.js`), not the canvas; the rules for editing and names are `src/game/builder.js`.
