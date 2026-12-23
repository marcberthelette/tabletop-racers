---
type: spec
status: Complete
epic: "19"
updated: 2026-12-23
---
# Spec 19-02: the Race screen

**Status:** Complete — 2026-12-23
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the single-player screen for one track

## Outcome
Race shows one track: its drawing, the player's best and the track record on the left with the track's options below, and a separate Race against menu for opponents and ghost. Mockups: `spec-19-02-race.png`, `spec-19-02-race-against.png` (the choices in it are examples).

## Out of scope
Mirror, reverse, weather and other new options (only room is left for them), notifications, tournaments, friends.

## Contract
Needs: the frame, `trackSvg` and `openPicker` of [[spec-19-01-track-picker]]; the existing `GET /api/v1/boards/<fingerprint>/<laps>`.
Provides: `openRace({ code, mode, laps, name, ghost, start, message })`, which [[spec-19-03-main-menu]], [[spec-19-08-leaderboard]] and later notifications call. `name` is optional, the title of a track the phone does not have. `ghost` is `{ time, samples, at, name }` or null. `start` (default false) starts the race at once. `message` is an optional line for the screen's message line. With no argument it opens the last track raced.
Needs: `openLeaderboard({ code, mode, laps, name, resume })`, where `resume` is true from the pause menu, from [[spec-19-08-leaderboard]]; until that is built, the Leaderboard icon opens today's board.
Provides, to [[spec-19-03-main-menu]]: `lastRaced()` returns `{ code, mode, laps, name }`, and `currentTrack()` returns the same shape for the track the Race screen showed last in this visit, or the finished track saved in the builder since, else `lastRaced()`; a deleted one falls back to `lastRaced()`.
Provides, to [[spec-19-08-leaderboard]]: `dropRecord(code)` forgets a kept track record; `pickedGhost()` returns the picked ghost (`{ time, samples, at, name, code, laps }` or null), `clearGhost()` removes it, also from a paused race, and `resumeWithGhost(ghost)` sets it and goes on with the paused race.

## Business rules
- `public/privacy.html` says that with Sync on, choosing a track sends its fingerprint and lap count, without the player ID, even with Ghost off.
- The last track, laps and title raced are saved.
- Until [[spec-19-04-builder-section]], the bar's Track Builder opens the shown track, as Track Editor does today.
- Until [[spec-19-04-builder-section]], Change track also lists unfinished tracks (`allowUnfinished`), and picking one opens it in the builder.
- Menu after any race returns to this screen, which replaces the return to the picker of [[spec-19-01-track-picker]].
- Left column, top to bottom: track name, "Your best", "Track record" with its holder, then the track's options. Today's only option is Laps (1 to 5, a stepper). No control shows for an option that does not exist.
- Track record: the board's first row for this track and laps. Asked only with Sync on, with no player ID, and only after the track and laps stay chosen for one second. Otherwise, or on an unpublished track or no answer, it shows a dash and the reason.
- Action bar: Change track (the picker), Race against, Race.
- Race against holds Opponents, Opponent level and My ghost, with the values Settings has today. Opponents and level leave Settings.
- The Leaderboard icon is on this screen (and on Race's pause menu), nowhere else.
- Edit, Share and Publish are not on this screen ([[spec-19-04-builder-section]]).
- A ghost picked on the leaderboard is named in Race against and can be cleared there.

## Decided by the agent
- The record is asked with a call that sends no `X-Player-ID` (today's board call sends it with Sync on).
- The "New version available · Update" line shows on this screen until [[spec-19-03-main-menu]].
- The leaderboard closes itself before it calls `openRace`.
- An unfinished track is never shown here: one saved unfinished in the builder leaves the previous track shown.
- The record is asked again after a race only once the upload has finished, and that answer is not kept for the visit; a kept "Not published" is dropped after a Publish.
- The last-track reader always gives a name; with nothing saved the screen shows Short loop, 3 laps.
- Coming back from the builder or a notice without saving keeps the shown track.
- "Raced" means a race started from this screen, `start` included.
- A null or absent `ghost` keeps a ghost already picked; passing one turns My ghost on; with My ghost off no ghost is raced.
- The leaderboard reads and clears the picked ghost through a small export; a pick from the pause menu resumes the race without `openRace`.
- Track Builder on an online track the phone lacks opens an unsaved copy under a free name; a track added from a shared link becomes the shown track.
- The Account screen loses its Leaderboard icon too.
- The privacy sentence says that showing a track, on opening the game too, sends the request.
- "Menu after any race" means solo races from this screen; builder test drives and live races behave as today.
- `openRace` finds a saved track's `id` from its `code`; the saved last track is `{ code, mode, laps, name }`, with an exported reader for [[spec-19-03-main-menu]].
- `resume` for `openPicker` is a boolean; Change track passes all three tabs and opens on the chosen track's.
- A second `openRace` with `start` while a race is starting or running is ignored; with two tabs, the last save of the last track wins.
- `name` and the record holder's name are set as text.
- The record request bypasses the browser's HTTP cache.
- The back arrow is hidden until [[spec-19-03-main-menu]]; the header shows Account and Settings.
- The action bar's buttons shown until then fit at 568x320, shrinking padding if needed.
- The picker's chosen card is worked out from the code; Change track passes the screen's laps and `resume`.
- An online card sets the lap count, which the stepper can then change.
- With Sync on the server's answer says whether a track is published (404 is not).
- The record's dash says "Turn Sync on", "Not published", "No times yet" or "Not available right now".
- A failed record request is not cached; an answer for an earlier track or laps is dropped; leaving cancels the one-second wait; the record is asked again after the player's own race on the track.
- Race, Change track and Race against ignore double taps, as the menu does today.
- "Last raced" ignores builder test drives and live races; a deleted or unreadable one falls back to Short loop.
- The ghost download of [[spec-18-02-ghost-keep-fetch]] carries over; a picked ghost applies only to its own track and laps.
- My ghost is the saved on/off value the pause menu uses.
- Opponents offers None, 1, 2 and 3; the menu is titled "Race against".
- Shared links, their messages and the saved-track notices show over this screen; a track saved in the builder is shown on return.
- Multiplayer with an unsaved online track shown starts the room on Short loop.
- The record is kept for the visit, so going back and forth does not ask twice.
- The last track and laps raced are remembered across reloads, in the settings entry.
- The options scroll when they do not fit, with a visible cue; Laps is first.
- This screen replaces the menu card. Until [[spec-19-03-main-menu]] its action bar also holds Multiplayer and Track Builder.
- The stepper shows the bare number beside "Laps", and the opponent level is labelled "Level" on the card.
- The saved last track also notes whether it was one of the phone's own, so a deleted one falls back to Short loop while an online one stays.
- Change track allows unfinished tracks, so it lists saved tracks in the builder's order: unfinished first.
- Until [[spec-19-04-builder-section]], a player with Sync off has no Publish button anywhere: the menu's is gone, and the leaderboard offers Publish only with Sync on.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Does `openRace` open or start, and what is `ghost`? | `start` added (default false); `ghost` is `{ time, samples, at, name }` or null |
| 2 | How does the screen know an online track's title? | `openRace` takes `name`, saved with the last track; no argument opens the last one |
| 3 | How is a saved track edited before 19-04? | The bar's Track Builder opens the shown track |
| 4 | How is an unfinished track reached before 19-04? | Change track lists them, and picking one opens the builder |
| 5 | Should the privacy page mention the record request? | Yes |

## Acceptance scenarios
- **Unfinished.** Given an unfinished saved track, when it is picked with Change track, then it opens in the builder.
- **Start at once.** Given `start`, when `openRace` is called with a ghost, then the race starts with that ghost.
- **Record with Sync on.** Given a published track, when it stays chosen for a second, then the record and holder show.
- **Nothing sent without Sync.** Given a guest, when a track is chosen, then no request is made and the record shows a dash.
- **Laps.** Given 3 laps, when + is tapped, then 4 laps shows, with that lap count's best and record.
- **Race against.** Given opponents set to a number, when Race is tapped, then that many computer cars race.
- **Change track.** Given the picker, when a card is tapped, then the Race screen shows that track.

## Definition of done
- [x] Each scenario passes as a test, written first (waived by the owner on 2026-12-23: they pass, but the unit tests were written in one step with their code and the browser tests after it)
- [x] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [x] `docs/current/` says how these screens work now
- [x] `public/privacy.html` describes the record request
- [x] `make check` passes

## Status notes
Every scenario passes as a test. The Definition of done asks for tests written first; they were not. The owner accepted this on 2026-12-23.
