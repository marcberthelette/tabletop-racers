---
type: spec
status: Complete
epic: "09"
updated: 2026-12-18
---
# Spec 09-04: the pause menu asks, shows the board and switches the ghost

**Status:** Complete — 2026-12-17
**Epic:** [[epic-09]]
**Deliverable:** two pause-menu additions: a Leaderboard button and a Ghost on/off button, and a question before Restart and Menu, in `index.html`, `src/main.js` and `src/storage.js`.
**Pass:** later

## Outcome
In the pause menu a player can open the leaderboard of the track being raced and turn the ghosts on or off, and Restart and Menu ask before they throw the race away. These are points 3 and 4 the owner took out of the leaderboard fixes issue (#145); the pause menu itself is [[spec-07-02-pause-finish-settings]].

## Out of scope
A confirmation anywhere else (the finish panel, the menu, the builder, Settings); a ghost switch in Settings or on the menu; several ghosts at once and a colour per ghost (`docs/ideas.md`: sharing tracks and ghosts); the Racer line and login button on the main menu (the owner is not sure; in `docs/ideas.md`); boards for the player's own tracks.

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What to design (from the leaderboard fixes issue, #145) | A confirmation before Restart or Menu in the middle of a race; a pause-menu way to open the leaderboard and to turn the ghost on or off |
| 2 | Review round 1: with the ghost off, should confirming "Race its ghost" turn it on? | Yes |
| 3 | One ghost or several, and their colour (review round 1) | A single ghost for now: the player's own best time, anyone on the leaderboard, or nothing. Several ghosts at once and their colours come later (`docs/ideas.md`) |
| 4 | After trying it (issue #150) | The Ghost button has 2 choices (Personal best, Off), or 3 with a leaderboard ghost picked (leaderboard, Personal best, Off); on the pause board "Race its ghost" is "Resume" |

## Contract
**Provides:** one saved on/off value for ghosts in the `tabletop-racers:settings` entry (on by default), and the confirmation before a race is thrown away.

**Needs:** [[spec-07-02-pause-finish-settings]] for the pause panel, [[spec-09-02-leaderboard]] for the board and [[spec-04-01-ghost]] for the ghost. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules
- **Restart and Menu ask first.** On the pause panel, Restart shows "Restart this race?" and Menu shows "Leave the race?", each with the action and Cancel, using the game's existing question dialog. Only the confirmed answer acts: cancel returns to the pause panel, counts no try and changes nothing. Resume and the pause button never ask. Where Menu reads "Builder" (the builder's test drive) the question reads "Leave the race?" the same. The finish panel never asks: the race is over.
- **A try is counted only on the confirmed answer**, as today ([[spec-09-02-leaderboard]]): the confirmed Restart or Menu counts, Cancel does not.
- **The leaderboard from the pause menu.** A "Leaderboard" button on the pause panel opens the same board screen over the paused race, for the track, mode and laps being raced (Random shows the loop that was picked). It is shown only when the race has a board (a built-in track); not in the builder's test drive or for a saved track. Back returns to the pause panel, with the race still paused underneath.
- **Resume from the pause board** (changed by issue #150, owner answer #4; it restarted the race before). On the board opened from the pause menu the button reads "Resume" instead of "Race its ghost": it picks that ghost and goes straight back to the same race, which continues: no question, no restart, no try counted. The ghost plays from the race's own clock, so it appears where that racer was at this moment. Opened from the menu the button stays "Race its ghost" and starts a race.
- **One ghost at a time.** A race shows at most one ghost car: the leaderboard ghost the player picked, the player's own personal-best ghost, or none, as the Ghost button says. They never show together.
- **The Ghost button** (changed by issue #150). Without a picked leaderboard ghost it has 2 choices, "Ghost: Personal best" and "Ghost: Off", and each tap switches. With one picked it has 3: "Ghost: <racer name>", "Ghost: Personal best", "Ghost: Off", and each tap steps to the next in that order, round again. It shows on Resume. Only Personal best and Off are saved; the picked ghost stays in memory (as today), so after a reload the button has 2 choices.
- **Picking a ghost turns it on** (owner answer #2): picking a ghost on the board, from the pause menu or the menu, sets the Ghost button to that ghost, also when it was Off. "Clear ghost" on the board drops the picked ghost, also from the race that is running, and the button has 2 choices again (Personal best, unless it was Off).
- **Hiding is only hiding.** With the ghost off the race still records its run, still saves a new best time and ghost, and still races the same: only the drawing of the ghost car is off. A picked ghost stays picked; stepping the button back to it shows it again.
- **On or Off is kept** across races and page reloads (one saved value, on by default), until the player changes it. Which board ghost is picked stays in memory only, as today.
- **The pause panel keeps its rules from 07-02:** same panel, Resume as the main action, keyboard and focus behaviour, no tap guard of its own; the new buttons do not sit where the driving pads do.
- **The question dialog cannot be answered by a tap that opened it:** buttons act on pointer down as everywhere, and the tap guard of the dialog applies as for the other questions.

## Decided by the agent
- The ghost button looks like the other pause buttons, in the secondary style, with its state in its text; no toggle graphic. The panel gets a first row of secondary buttons, Leaderboard and Ghost, above the second row's Restart, Settings and Menu, with Resume still alone at the bottom right.
- One saved on/off value, kept in the existing `tabletop-racers:settings` entry through `src/storage.js`, on by default; a missing or unknown value reads as On and it is never sent anywhere; the owner asked for the pause menu only, so Settings gets no row (a "Show ghosts" row is a later pass if wanted).
- The Ghost button is shown only when a ghost can exist (a race on a track that keeps ghosts); not on a track with none, such as the builder's test drive.
- The confirmation text is the existing dialog's: "Restart this race?" with "Restart" and "Cancel"; "Leave the race?" with "Leave" and "Cancel" (reading "Menu" or "Builder" would repeat the button).
- Cancel leaves the pause panel exactly as it was, with focus cleared as for other dialogs.
- The leaderboard asks the same questions as from the menu (the same board screen and calls); with Sync off it shows what it shows from the menu today.
- Pausing, the board and the question stack, so Escape or the pause key inside a dialog does what it does for the existing dialogs.
- The pause button, rotating to portrait and hiding the tab still pause the race as today; none of them asks anything.

- A confirmed Restart or Menu counts a try only if the race reached Go, as `docs/current/server.md` says; the countdown and the builder's test drive count nothing.
- A double tap on the confirm button, or Enter with Escape, acts once: the dialog closes on the first pointer down, so one race starts and one try counts.
- Opening the board while paused makes the same calls as the menu's board; a slow or failed call shows "Not available right now" and leaves the pause panel usable.
- Hiding the ghost cannot be used to cheat: the run is still recorded, saved and sent, and the server checks it.

- Found in the build: the scene did not redraw when only the board ghost moved or was switched off while the player's car stood still; its "has anything changed" check now includes the board ghost (`src/render/scene.js`).
- With no own best yet and no picked ghost, the button still reads "Ghost: Personal best": the label is the choice, not whether a car exists.
- A leaderboard ghost picked from the pause menu is built onto the running race at once, moved onto its layout as at a start. A restart keeps the choice made (leaderboard, personal best or off) while the picked ghost still fits the track; a race on another track falls back to personal best.
- The on/off field is optional in the stored settings entry, so an older entry reads as On with no migration.
- Escape on a question acts as Cancel and focus returns to the button that opened it. The game keeps no browser history, so the phone's back button is not handled here (it leaves the page, as everywhere in the game); Esc and the on-screen Back go up one layer (question, board, pause panel).
- `docs/current/server.md` and `docs/current/racing.md` lose their "board ghost beside the own ghost" text when this is built.

## Acceptance scenarios
- **Restart asks.** Given a paused race, when the player taps Restart, then "Restart this race?" shows; Cancel returns to the pause panel with the race unchanged and no try counted; Restart starts a new race and counts one try.
- **Menu asks.** Given a paused race, when the player taps Menu and confirms, then the menu shows and one try is counted; on Cancel the pause panel remains.
- **Resume never asks.** Given a paused race, when the player taps Resume, then the race continues with no question.
- **Finish never asks.** Given the finish panel, when the player taps Race again or Menu, then there is no question.
- **Board from the pause menu.** Given a paused race on a built-in track, when the player taps Leaderboard, then the board for that track, mode and laps shows; Back returns to the pause panel and Resume continues the same race.
- **No board without a board track.** Given a paused test drive from the builder or a race on a saved track, then there is no Leaderboard button.
- **Resume from the board.** Given a paused race, when the player opens the board from the pause menu, picks a row and taps Resume, then no question shows, the race is the same race (time not reset, no new try), the pause panel is gone, the Ghost button reads "Ghost: <name>" and that ghost car is drawn at the race's current time.
- **Menu unchanged.** Given the board opened from the menu, then its button reads "Race its ghost" and starts a race against that ghost.
- **Ghost off.** Given a paused race with no picked ghost, when the player taps "Ghost: Personal best" and resumes, then no ghost car is drawn and the button reads "Ghost: Off", and one tap more brings the personal-best ghost back; a new best time is still saved with its ghost.
- **Three choices.** Given a leaderboard ghost picked, when the player taps Ghost repeatedly, then it reads "Ghost: <name>", "Ghost: Personal best", "Ghost: Off", then the name again, drawing only that one ghost each time.
- **Clear ghost.** Given a picked ghost, when the player taps "Clear ghost", then the button has 2 choices again.
- **Picking turns it on.** Given the ghost Off, when the player picks a ghost from the pause board with Resume, then that ghost is drawn and the button reads its racer name.
- **Off is kept.** Given the ghost switched off, when the player restarts, races another track or reloads the page, then no ghost is drawn until the button is turned on again.
- **No ghost switch where no ghost.** Given a paused race with nothing that keeps ghosts, then there is no Ghost button.

## Definition of done
- [x] Each scenario passes as a test, written first (rules in `tests/`, the screens in `e2e/` on the Android and iPhone projects)
- [x] `docs/current/` describes the pause panel and the saved ghost choice
- [x] `make check` passes
