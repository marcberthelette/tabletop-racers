---
type: spec
status: Built
epic: "34"
updated: 2026-12-29
---
# Spec 34-04: the builder menu

**Status:** Built — `make check` on the iPhone browser is owed to CI (2026-12-29)
**Reviewed:** 2026-12-29 · Model: Sonnet · Effort: high · Size: medium
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the screen the main menu's Track Builder opens
**Guarded:** no

## Outcome
Track Builder opens a menu showing the track, its table (Road or Table) and size (Small, Medium, Large), with Manual builder, Open, Save, More and Race.

## Out of scope
The other screens' own buttons: Tiles ([[spec-34-07-tiles-screen]]), Waypoints and Obstacles ([[spec-34-06-layer-editors]]), Generate ([[spec-34-08-generate-screen]]) each add theirs.

## Contract
Needs: `TABLES`, `tableSize`, `resize` of [[spec-34-01-table-size-format]].
Provides: `tableSvg(track)` in `src/render/tiles.js`, the picture of the whole table with the track, spots and open-table cereal on it, for any size and unfinished tracks too, reused by [[spec-34-08-generate-screen]]; `openBuilderMenu()` and `openManualBuilder()`; one track in edit, shared by every builder screen, in `src/ui/edit.js`: `current()` gives `{ track, mode, savedId, name, unsaved, canUndo, canRedo, generated, obstacles }` (the last two are what Generate and Generate obstacles laid); `apply(track, mode?, laid?)` is one undo step, `laid` being `{ generated }` or `{ obstacles }`, and answers whether it removed a cup or cereal from the start; `open(entry)` loads a track and sets what unsaved is compared with; `undo()`, `redo()`, `clearHistory()`, and `onChange(listener)`; a button row `#builder-tools` on the menu and `#manual-tools` on the manual builder, that the later specs add to. On every other builder screen Back returns to the screen that opened it; the manual builder's Back always returns to the menu. Manual builder opens today's builder screen, which loses Back-to-main-menu, Open, Road / Table, Save and More and keeps Generate, Generate obstacles, Flip, waypoints and surfaces until [[spec-34-06-layer-editors]] and [[spec-34-08-generate-screen]].

## Business rules
- The menu shows a picture of the whole table with the track on it, drawn with the same pieces as the Race screen and not cropped to them.
- Changing the size moves the pieces and spots with it, is one undo step and counts as an unsaved change. A size the pieces do not fit is dimmed. Spots left off a smaller table are removed in the same step, without asking, and the screen says how many. Tapping the current size does nothing.
- A new track takes the size last chosen; the first time, Medium.
- Back to the main menu asks "Discard changes?" when there are unsaved changes; moving between builder screens never does.
- Open, Save, More (New track, Random boosts, Share, Publish, Publish as, Rename, Delete) and Race behave as today. A test drive comes back to the screen it started from.
- Everything is on screen at 568 by 320.
- An empty grid is one with no pieces, spots or switches, whatever its size: it never asks "Discard changes?" or "Replace the tiles on the grid?".
- New track and opening with no last track use the size last chosen; "Clear the grid" keeps this track's size; the screen behind follows the track's size.
- Taps are ignored for 300 ms after a builder screen changes.
- A size change on a published track can only be saved as a new track, as a Road / Table change does, unraceable tracks included.
- Going back to the saved size puts the pieces back where they were saved.
- Only a tap on a size sets the size last chosen.
- A late server answer redraws in place, without switching screen or clearing Undo, and updates any builder screen. Every builder screen is shut under dialogs and cards, as the builder is today.
- Leaving the manual builder ends Step by step, Flip and a held drag.

## Answered by the owner
| Question | Answer |
| --- | --- |
| Where do Open, Save, More and Race go? | On the builder menu, with a picture of the track |
| Does a new track take the last size chosen? | Yes; Medium the first time |
| Are spots that fall off a smaller table removed without asking? | Yes, and the screen says how many |
| Does the builder menu have Undo and Redo? | Yes, both, under the picture |
| Does the manual builder also have Waypoints, Obstacles and Generate? | Yes, on both it and the menu |
| Is the menu's picture the whole table or cropped to the track? | The whole table |
| Does "Clear the grid" keep this track's size? | Yes |
| Epic review: who builds the picture of the whole table? | This spec; the Generate screen reuses it |

## Decided by the agent
- Tapping the menu's picture does nothing; it shows spots and the open table's cereal.
- The unsaved check compares the table size, unfinished tracks included. The last size is a `table` field of the settings entry.
- Leaving the manual builder also ends the waypoint and surfaces modes, until [[spec-34-06-layer-editors]].
- An empty grid of a size is `resize(emptyTrack(), size)`; the picture of an empty or unfinished grid shows the table with whatever it has.
- Each `open…()` call remembers the screen it was called from. Esc on the menu acts as Back.
- Saved positions come back with the saved size only when the pieces are otherwise unedited.
- A cup or cereal removed from the start by a change says so on the screen that is up.
- Refusing "Clear the grid" from the menu's More stays on the menu.
- At 568 by 320 the picture sits on one side and the controls on the other.
- The shared track is one module; it also keeps what Generate and Generate obstacles last laid, so their "Replace?" questions work from any screen.
- New track and Open stay on the menu and show the result in the picture.
- Going back to the saved size with nothing lost is no unsaved change; a dimmed size does nothing.
- A late server answer changes nothing while a dialog is open or after an edit; a size change is an edit.
- The menu shows the track's name, and save and waypoint messages on its problem line.
- The last size chosen is kept in the settings entry; a stored value not in `TABLES` reads as Medium.
- A test drive remembers the builder screen it started from.
- The menu uses the common screen frame: header with Back, action bar with Open, More, Save and Race.
- Track problems are shown under the picture, and Race is dimmed as today.
- Undo and Redo sit under the picture and act on the same history as the other builder screens.
- Step by step leaves More, since the manual builder holds it ([[spec-34-05-manual-builder]]); until then it stays in More and opens the manual builder.

## Acceptance scenarios
- **Entry.** Given the main menu, when Track Builder is tapped, then the menu shows the last built track.
- **Size.** Given an empty grid, when Small is tapped, then the manual builder shows 8 by 6.
- **Does not fit.** Given a box 10 wide, then Small is dimmed.
- **Back.** Given a piece placed, when Back is tapped from the manual builder, then the menu shows it with no question.

## Definition of done
- [x] Each scenario passes as a test ~~, written first~~ (the screen tests came after the code)
- [x] The screen passes the layout test at all three sizes
- [x] `docs/current/` says how it works now
- [ ] `make check` passes
