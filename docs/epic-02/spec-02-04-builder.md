---
type: spec
status: Specified
epic: "02"
updated: 2026-12-11
---
# Spec 02-04: build your own track

**Status:** Specified — 2026-12-11
**Epic:** [[epic-02]]

## Outcome
The player builds a track from tiles on their phone, sees what is wrong until it connects, saves it, and races it like a built-in track.

## Out of scope
Sharing tracks, undo history, choosing the grid size, crossings and junctions.

## Business rules
- **Grid:** the builder shows the whole 12 by 8 grid at once.
- **Placing:** drag a tile from a palette (straight, curve, start/finish, start, finish) onto a cell; dropping on a filled cell replaces its tile. Tap a placed tile to turn it 90 degrees clockwise. Drag a placed tile off the grid to remove it.
- **Checking:** the builder checks the track after every change, for the mode the player has chosen (laps or A to B), and marks every problem cell with its message from [[spec-02-01-tile-track]]. "Race" is enabled only when the track is valid for that mode.
- **Saving:** tracks have a name (1 to 30 characters) and are saved on the phone, invalid ones too, so work is not lost. Up to 50 tracks; past that, saving says the list is full. Tracks can be renamed and deleted (with a confirmation).
- **Built-in tracks** cannot be changed, but can be copied into a new track.
- **Racing:** a valid saved track appears in the race menu and races as in [[spec-02-03-race]], with its own best times. Changing a track clears its best times.
- Storage goes through the module from [[spec-02-03-race]]; broken entries are skipped and reported once, never crash the list.

## Acceptance scenarios
- **Place and turn.** Given an empty grid, when a curve is dragged onto a cell and tapped twice, then that cell holds a curve turned 180 degrees.
- **Live problems.** Given a loop with one gap, when shown in the builder, then the cells next to the gap are marked and "Race" is disabled.
- **Fix it.** Given that track, when the missing tile is placed correctly, then no cell is marked and "Race" is enabled.
- **Mode matters.** Given a valid A to B track, when the mode is switched to laps, then problems are shown and "Race" is disabled.
- **Save and reopen.** Given a track saved as "Kitchen", when the game is reloaded and "Kitchen" opened, then the same tiles are on the grid.
- **Full.** Given 50 saved tracks, when a 51st is saved, then the player is told the list is full and nothing is lost.
- **Copy built-in.** Given a built-in track, when copied, then a new editable track with the same tiles exists and the built-in one is unchanged.
- **Race it.** Given a valid saved track, when raced on a phone, then the race runs and the finish screen shows a time (browser test).
- **Broken save.** Given one corrupted saved track, when the list opens, then the other tracks show and the game does not crash.

## Definition of done
- [ ] Each scenario is a test, written first and seen failing
- [ ] Placing, turning and removing work by touch on both phones (browser tests)
- [ ] `make check` passes on both phones
