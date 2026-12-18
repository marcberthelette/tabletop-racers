---
type: spec
status: Complete
epic: "02"
updated: 2026-12-18
---
# Spec 02-04: build your own track

**Status:** Complete — 2026-12-13
**Epic:** [[epic-02]]
**Pass:** first: it built something not yet shipped.
**Deliverable:** the track builder screen in `src/ui/builder.js`, and saved tracks in `src/storage.js`: place, check, save, copy, edit and delete the player's own tracks, and race them.

## Outcome
The player builds a track from tiles on their phone, sees what is wrong until it connects, saves it, and races it like a built-in track.

## Out of scope
Sharing tracks, undo history, choosing the grid size, crossings and junctions. Recovering unsaved work after the phone closes the tab (owner answer #9). Keeping saved tracks when the browser clears the site's storage, such as iPhone Safari after about 7 days without a visit (unconfirmed; owner answer #10).

## Contract
**Provides:** `createTracks(open)` (saved tracks, at most `MAX_TRACKS = 50`, one entry `tabletop-racers:track:<id>` each, in the track format with a name and a mode added) and the builder screen. A saved track races like a built-in one, with best times under the track id `saved-<id>`.

**Needs:** [[spec-02-01-tile-track]] for the check and the format, [[spec-02-03-race]] for the storage module and the race. Written after the build, from the code as shipped.

## Business rules
- **Grid:** the builder shows the whole 12 by 8 grid at once. On small phones grid cells shrink to fit, about 40 CSS pixels and smaller on very short screens, never scrolling; the palette and buttons stay at 44 or more. This is the one exception to the style guide's 44-pixel rule.
- **Placing:** drag a tile from a palette (straight, curve, start/finish, start, finish) onto a cell; dropping on a filled cell replaces its tile. Tap a placed tile to turn it 90 degrees clockwise: it lights up on `pointerdown` and turns on release if the finger barely moved, so a drag never turns it by accident (a builder exception to the style guide's react-on-`pointerdown` rule). Drag a placed tile off the grid to remove it.
- **Checking:** the builder checks the track after every change, for the mode the player has chosen (laps or A to B), and marks every problem cell with its message from [[spec-02-01-tile-track]]. "Race" is enabled only when the track is valid for that mode. In the builder, "Race" is a test drive of the current tiles, saved or not: it records no best time and comes back to the builder with the edits kept.
- **Saving:** only when the player taps Save; leaving the builder with unsaved changes asks "Discard changes?". Tracks have a name (1 to 30 characters) and are saved on the phone, invalid ones too, so work is not lost. Names are unique, ignoring case and outer spaces; a taken name says "That name is taken". Up to 50 tracks; past that, saving says the list is full. Names, the 50 limit and whether the tiles differ are checked against what is in storage at the moment of saving; if the same track is saved from two tabs, the last save wins, with no dialog (owner answer #12). One exception: a tab never saves over a track that a newer version of the game has rewritten; it refuses, says "Saved by a newer version: reload" and keeps the edits (owner answer #14). When saving fails because storage is off, full or throws, the builder says "Could not save on this phone", stays open and keeps the edits (owner answer #13). Tracks can be renamed and deleted (with a confirmation).
- **Built-in tracks** cannot be changed, but can be copied into a new track.
- **Racing:** a valid saved track appears in the race menu and races as in [[spec-02-03-race]], with its own best times. Saving a track whose tiles differ from its saved version clears its best times, after a warning before the save; renaming keeps them.
- Storage goes through the module from [[spec-02-03-race]]. A broken saved entry is skipped in the list, kept in storage, not counted toward the 50, and reported with a short notice once per load that offers "Delete it", with a confirmation; it never crashes the list. An entry saved by a newer version of the game is not broken: it is skipped and kept the same way, but its notice says "Saved by a newer version: reload" and offers no Delete.

## Decided by the agent
- **Builder layout:**
  - the palette is a column on the left;
  - Menu, Laps, A to B, Save and Race are a column on the right;
  - the grid takes what is left, square cells sized to fit;
  - the problems sit in one line under the grid, after the track's name.
  
  On a 568 by 320 phone the cells are about 32 CSS pixels.
- **Problem cells:** a red outline. The line under the grid lists each different message once; a problem with no cell, such as a missing start/finish, shows only there.
- **Touch:**
  - a finger that moves more than 10 CSS pixels is a drag, not a tap;
  - a placed tile dragged onto another cell moves there, turned as it was, replacing what was there;
  - dropped anywhere off the grid, it is removed.
- **New tracks:** start empty, in laps mode. The mode is saved with the track.
- **Saving:**
  - Save opens a small dialog for the name;
  - the best-times warning shows in that dialog only when the track has a best time to lose, and the button becomes "Save anyway";
  - a full list says "The list is full: delete a track to save another".
- **Names:** a track cannot take the name of a built-in track either.
- **Test drive:** a race of 1 lap, or the A to B run. Its finish screen shows no best time, and its Menu buttons read "Builder".
- **Race menu:**
  - built-in tracks first, then saved ones by name, in a list that scrolls;
  - an unfinished saved track shows "· unfinished": it can be edited but not raced;
  - Edit and Delete track work on saved tracks, Copy on any track, New track opens an empty grid.
- **Copying:** saves at once under the next free name ("Short loop copy", then "Short loop copy 2") and opens the copy in the builder.
- **Unreadable saves:**
  - the menu notice offers "Delete it" (or "Delete them" for several) and OK, and stays until one is tapped;
  - a track a newer version wrote is never deleted.
- **Storage:** each saved track is one storage entry, `tabletop-racers:track:<id>`, in the track file format with its name and mode added. Its best times use the track id `saved-<id>`, and deleting a track deletes them too.

## Answered by the owner (2026-12-12)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Autosave or a Save button? | A Save button; leaving with unsaved changes asks "Discard changes?" |
| 2 | When does changing a track clear its best times? | Only when the saved tiles differ from before, with a warning before saving. Renaming keeps them |
| 3 | Can two tracks share a name? | No, ignoring case and outer spaces: "That name is taken" |
| 4 | Is a broken saved track shown, kept, counted? | A short notice once per load; kept in storage; not counted toward the 50 |
| 5 | Small phones: shrink cells or scroll? | Keep the whole grid; cells may shrink to about 40 px; palette and buttons stay at 44 px or more |
| 6 | What does "Race" in the builder do with unsaved or never-saved tiles? | A test drive of the current tiles: no best time, back to the builder with the edits kept |
| 7 | Screens too short for 40 px cells? | Cells shrink further to fit; no scrolling; palette and buttons stay at 44 px or more |
| 8 | Can a broken saved track be removed? | Yes: its notice offers "Delete it", with a confirmation |
| 9 | Unsaved work lost if the phone closes the tab? | Accepted for now; a recovery draft only if players ask |
| 10 | The browser may clear saved tracks, such as iPhone Safari after about 7 days unvisited (unconfirmed)? | Accepted for now; written in `docs/current/`; revisit with sharing or export |
| 11 | A track saved by a newer version, seen from an older tab: offer "Delete it"? | No: "Saved by a newer version: reload", no Delete; Delete only for entries that cannot be read |
| 12 | The same track saved from two tabs? | The last save wins, with no dialog; names, the limit and "tiles differ" are checked against storage at the moment of saving |
| 13 | What does the player see when Save fails (storage off, full or throwing)? | "Could not save on this phone"; the builder stays open with the edits kept |
| 14 | An older tab saving over a track a newer version rewrote? | Refused: "Saved by a newer version: reload", edits kept; an exception to #12 |

## Acceptance scenarios
- **Place and turn.** Given an empty grid, when a curve is dragged onto a cell and tapped twice, then that cell holds a curve turned 180 degrees.
- **Live problems.** Given a loop with one gap, when shown in the builder, then the cells next to the gap are marked and "Race" is disabled.
- **Fix it.** Given that track, when the missing tile is placed correctly, then no cell is marked and "Race" is enabled.
- **Mode matters.** Given a valid A to B track, when the mode is switched to laps, then problems are shown and "Race" is disabled.
- **Test drive.** Given a valid track with unsaved changes, when "Race" is tapped and the race finished, then no best time is recorded and the builder shows the same tiles, still unsaved.
- **Save and reopen.** Given a track saved as "Kitchen", when the game is reloaded and "Kitchen" opened, then the same tiles are on the grid.
- **Unsaved.** Given a changed track not yet saved, when the player leaves the builder, then "Discard changes?" is asked and nothing is saved without Save.
- **Name taken.** Given a track named "Kitchen", when another track is saved as " kitchen ", then "That name is taken" shows and nothing is saved.
- **Best times.** Given a saved track with a best time, when it is renamed and saved, then the best time stays; when a tile is changed and saved after the warning, then the best time is cleared.
- **Two tabs.** Given the same track open in two tabs, when both save different tiles, then the track holds the tiles of the last save and no dialog is shown.
- **Save fails.** Given storage that refuses writes, when Save is tapped, then "Could not save on this phone" shows, the builder stays open and the tiles are unchanged.
- **Older tab.** Given a track rewritten by a newer format version while an older tab has it open, when the older tab saves, then the save is refused, "Saved by a newer version: reload" shows, storage is unchanged and the edits stay on the grid.
- **Full.** Given 50 saved tracks, when a 51st is saved, then the player is told the list is full and nothing is lost.
- **Copy built-in.** Given a built-in track, when copied, then a new editable track with the same tiles exists and the built-in one is unchanged.
- **Race it.** Given a valid saved track, when raced on a phone, then the race runs and the finish screen shows a time (browser test).
- **Broken save.** Given one corrupted saved track, when the list opens, then the other tracks show, a notice says one track could not be read, the entry stays in storage, and the game does not crash; when "Delete it" is tapped and confirmed, the entry is gone and the notice no longer shows.
- **Newer save.** Given a saved track written by a newer format version, when the list opens, then the other tracks show, the notice says "Saved by a newer version: reload", no "Delete it" is offered, and the entry stays in storage.
- **Small phone.** Given the smallest emulated phone in landscape, when the builder opens, then the whole grid shows and the palette and buttons are at least 44 by 44 CSS pixels (browser test).

## Definition of done
- [x] Each scenario is a test, written first and seen failing
- [x] Placing, turning and removing work by touch on both phones (browser tests)
- [x] `make check` passes on both phones
- [x] `docs/current/` says saved tracks live only in this browser on this phone and may be cleared by the browser (owner answer #10)
