---
type: spec
status: Specified
epic: "09"
updated: 2026-12-17
---
# Spec 09-04: the pause menu asks, shows the board and switches the ghost

**Status:** Specified — 2026-12-17
**Epic:** [[epic-09]]
**Pass:** later

## Outcome
In the pause menu a player can open the leaderboard of the track being raced and turn the ghosts on or off, and Restart and Menu ask before they throw the race away. These are points 3 and 4 the owner took out of the leaderboard fixes issue (#145); the pause menu itself is [[spec-07-02-pause-finish-settings]].

## Out of scope
A confirmation anywhere else (the finish panel, the menu, the builder, Settings); a ghost switch in Settings or on the menu; one switch per ghost; a different colour per ghost (`docs/ideas.md`); the Racer line and login button on the main menu (the owner is not sure; in `docs/ideas.md`); boards for the player's own tracks.

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What to design (from the leaderboard fixes issue, #145) | A confirmation before Restart or Menu in the middle of a race; a pause-menu way to open the leaderboard and to turn the ghost on or off |

## Business rules
- **Restart and Menu ask first.** On the pause panel, Restart shows "Restart this race?" and Menu shows "Leave the race?", each with the action and Cancel, using the game's existing question dialog. Only the confirmed answer acts: cancel returns to the pause panel, counts no try and changes nothing. Resume and the pause button never ask. Where Menu reads "Builder" (the builder's test drive) the question reads "Leave the race?" the same. The finish panel never asks: the race is over.
- **A try is counted only on the confirmed answer**, as today ([[spec-09-02-leaderboard]]): the confirmed Restart or Menu counts, Cancel does not.
- **The leaderboard from the pause menu.** A "Leaderboard" button on the pause panel opens the same board screen over the paused race, for the track, mode and laps being raced (Random shows the loop that was picked). It is shown only when the race has a board (a built-in track); not in the builder's test drive or for a saved track. Back returns to the pause panel, with the race still paused underneath.
- **Race its ghost from the pause menu** restarts the race, so it asks "Restart this race?" first; confirmed, it counts a try like Restart, and the race starts against that ghost. Cancel returns to the board.
- **A ghost switch.** A "Ghost: On" / "Ghost: Off" button on the pause panel hides or shows every ghost in the race: the player's own best-time ghost and a board ghost. The change shows when the race resumes.
- **Hiding is only hiding.** With the ghost off the race still records its run, still saves a new best time and ghost, and still races the same: only the drawing of the ghost cars is off. A board ghost stays chosen; turning the switch on shows it again.
- **The choice is kept** across races and page reloads (one saved value, on by default), until the player changes it. It is the same switch whether it was set in a race or after a reload.
- **The pause panel keeps its rules from 07-02:** same panel, Resume as the main action, keyboard and focus behaviour, no tap guard of its own; the new buttons do not sit where the driving pads do.
- **The question dialog cannot be answered by a tap that opened it:** buttons act on pointer down as everywhere, and the tap guard of the dialog applies as for the other questions.

## Decided by the agent
- The ghost switch looks like the other pause buttons, in the secondary style, with its state in its text ("Ghost: On"); no toggle graphic. The panel gets a second row of secondary buttons, Leaderboard and Ghost, above the first row's Restart, Settings and Menu, with Resume still alone at the bottom right.
- One saved value for both ghosts, on by default; the owner asked for the pause menu only, so Settings gets no row (a "Show ghosts" row is a later pass if wanted).
- The ghost switch is shown only when a ghost can exist (a race on a track that keeps ghosts); not on a track with none, such as the builder's test drive.
- The confirmation text is the existing dialog's: "Restart this race?" with "Restart" and "Cancel"; "Leave the race?" with "Leave" and "Cancel" (reading "Menu" or "Builder" would repeat the button).
- Cancel leaves the pause panel exactly as it was, with focus cleared as for other dialogs.
- The leaderboard asks the same questions as from the menu (the same board screen and calls); with Sync off it shows what it shows from the menu today.
- Pausing, the board and the question stack, so Escape or the pause key inside a dialog does what it does for the existing dialogs.
- The pause button, rotating to portrait and hiding the tab still pause the race as today; none of them asks anything.

## Acceptance scenarios
- **Restart asks.** Given a paused race, when the player taps Restart, then "Restart this race?" shows; Cancel returns to the pause panel with the race unchanged and no try counted; Restart starts a new race and counts one try.
- **Menu asks.** Given a paused race, when the player taps Menu and confirms, then the menu shows and one try is counted; on Cancel the pause panel remains.
- **Resume never asks.** Given a paused race, when the player taps Resume, then the race continues with no question.
- **Finish never asks.** Given the finish panel, when the player taps Race again or Menu, then there is no question.
- **Board from the pause menu.** Given a paused race on a built-in track, when the player taps Leaderboard, then the board for that track, mode and laps shows; Back returns to the pause panel and Resume continues the same race.
- **No board without a board track.** Given a paused test drive from the builder or a race on a saved track, then there is no Leaderboard button.
- **Race its ghost asks.** Given the board open from the pause menu, when the player taps Race its ghost, then "Restart this race?" shows; confirming restarts the race against that ghost and counts one try; Cancel returns to the board.
- **Ghost off.** Given a paused race with a ghost showing, when the player taps "Ghost: On" and resumes, then no ghost car is drawn and the button reads "Ghost: Off"; a new best time is still saved with its ghost.
- **The choice is kept.** Given the ghost switched off, when the player restarts, races another track or reloads the page, then no ghost is drawn until the switch is turned on again.
- **Board ghost hidden.** Given a board ghost chosen and the switch off, then it is not drawn; turned on, it shows again without choosing it again.
- **No ghost switch where no ghost.** Given a paused race with nothing that keeps ghosts, then there is no Ghost button.

## Definition of done
- [ ] Each scenario passes as a test, written first (rules in `tests/`, the screens in `e2e/` on the Android and iPhone projects)
- [ ] `docs/current/` describes the pause panel and the saved ghost choice
- [ ] `make check` passes
