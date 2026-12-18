---
type: spec
status: Specified
epic: "13"
updated: 2026-12-18
---
# Spec 13-03: the lobby screens and the live race

**Status:** Specified — 2026-12-17
**Epic:** [[epic-13]]
**Pass:** first: nothing like it is shipped. (The pause menu it changes is shipped; the change is inside a live race only, so no solo player sees anything different.)

## Outcome
A player taps Multiplayer on the menu, creates a lobby or joins one with a code, sees who is in and who is ready, and taps Ready. The host starts the race. Everyone drives the same track at the same time and sees the others as live cars with their names. At the end a results panel lists the order, and everyone returns to the lobby to go again.

## Out of scope
- The rules and the server: [[spec-13-01-lobby-rules]] and [[spec-13-02-lobby-server]].
- Collision, chat, a join link or QR code, a list of open lobbies, rejoining after a drop.
- Best times, ghosts, tries, Sync or the boards for a lobby race: none of them is touched.
- Saving the lobby's track on the phone.

## Business rules
- **Entry.** The menu gets a Multiplayer button beside Race, with the same size and style. It is shown only when the server can be reached; a failed connection shows "Not available right now" and nothing else changes. A to B tracks are off, so only lap tracks can be picked.
- **Create.** Create uses the menu's current track, mode and laps and the player's racer name, and opens the lobby room. The host can change the track and laps in the room while no race is running; the others see the change at once and everyone's ready is cleared by it.
- **Join.** Join asks for the 4-letter code, with letters only, upper case, and Join and Back buttons. A refusal says why in a line: "No lobby with that code", "Lobby is full", "Race already started", "Not available right now".
- **The room.** It shows the lobby code large (to read out loud), the track name and laps, and a row for each member: racer name, a Host mark, and Ready or Not ready. A Ready toggle is the main action for a member. The host's main action is Start, shown disabled with a line "Waiting for <names>" until the rules allow it ([[spec-13-01-lobby-rules]]). Leave asks "Leave the lobby?" and goes back to the menu.
- **The track** a member races comes from the lobby's code and is never saved on their phone. If the code does not read on this phone's game version, the member sees "Update the game to race this" and cannot ready.
- **The start.** On the start message the game shows the usual F1 start lights, timed so the lights match the server's start time on every phone; every member starts from the track's start position.
- **Other cars** are drawn as see-through toy cars, each in the next free colour by join order (the player's own is as today), with the racer name over each. They are not drawn in the order of anything: with no collision, cars may overlap. A car is drawn 150 ms behind its last message and moved smoothly between two; a car with no message for 2 seconds is dimmed, and removed when it leaves.
- **The race.** Driving is as today, with no ghost. The HUD adds the player's place among those still racing ("2 / 4") beside the lap count. The player's finish time is sent when they cross the line.
- **The menu in a live race** (owner answer #4). The pause button and Esc show the world's panel with "Race is live" in place of "Paused"; the race and the other players' cars keep moving behind it, the player's car gets no input while it is open and the driving buttons are hidden under it. Resume closes it. Settings opens as today and returns to this panel. There is no Restart and no Leaderboard button. Menu asks "Leave the race?"; leaving tells the server, and the player goes to the menu, leaving the others racing.
- **Results.** When the server sends the results, the finish panel shows place, name and time for each who finished, "Did not finish" for the rest, the player's own row marked, and two buttons: Back to lobby (the main action) and Menu. Back to lobby returns to the room with nobody ready. No best time, "new best" celebration, board, ghost or Sync call is made for a lobby race, and nothing is written to the phone.
- **A closed lobby or a dropped connection.** The player sees "The lobby closed" or "Connection lost" in a panel with a Menu button, whether in the room or mid-race.
- **Settings and accessibility** work in the room and in a race as elsewhere; the panels follow the touch rules in `docs/autoincluded/STYLE_GUIDE.md`.

## Decided by the agent
- The join code is typed, 4 letters, with the keyboard of the phone; letters not in the code set are not accepted (no I, O or Q).
- Other cars are see-through at 60% and use the car shape the player has chosen for themselves, not their own car: cars are only a look so far, and sending a car choice is one more thing to send.
- The room lists members in join order; the host mark stays on the host, not first.
- "Race is live" is shown as a line at the top of the panel, in the accent colour; nothing else about the panel changes.
- Results wait 60 seconds after the first finish, as in [[spec-13-01-lobby-rules]]; the finish panel shows "Waiting for others" for a player who has finished until then.
- A lobby race does not count towards the 8th race that offers an Account screen ([[spec-07-07-menu-rework]]).
- The Multiplayer button sits on the menu's main row; its icon is not decided until an owner asks for one.
- Every screen is page elements in `src/ui/lobby.js`; remote cars are drawn by `src/render/` only; the socket code is `src/input/`-free and lives in `src/live.js`, which is the only file in the game that opens a socket.
- Speed: remote cars add under 1 ms a frame with 7 of them on a mid phone in the Playwright pixel project (a check holds it); positions use no more than 10 messages a second.

- From review round 1 (nothing open): racer names are set as text, never as HTML; the Multiplayer, Create, Join and Ready buttons are disabled while a request is pending, so a double tap sends one; Back to lobby and Menu do nothing on a second tap; when the host changes the track while a member shows "Update the game to race this", readability is checked again against the new code; a socket that drops between the results and Back to lobby shows "Connection lost" once, with no retry; messages from a member ID not in the lobby are ignored and a leaving car drops its smoothing buffer; the client's own finish time is trusted, which is harmless because no board, best time or ghost is touched (said in `docs/current/multiplayer.md`). A create message with the longest track code (39 characters, `MAX_CODE`), the longest name and the other fields stays under the 256-byte `maxPayload` of [[spec-13-02-lobby-server]].

## Acceptance scenarios
- **Create and join.** Given two emulated phones, when the first creates a lobby and the second joins with the code, then both rooms list both names and the code.
- **Bad codes.** Given a code that does not exist, a full lobby or a started race, when a player joins, then they see the matching line and stay on the Join screen.
- **Ready gate.** Given a host and one member not ready, then Start is disabled and reads "Waiting for <name>"; when the member taps Ready, then Start is enabled; when a new member joins, then it is disabled again.
- **Track change.** Given a room where the member is ready, when the host changes the laps, then the member sees the new laps and is no longer ready.
- **Same start.** Given two phones, when the host taps Start, then both show the lights and the race starts on both within 100 ms of each other.
- **Live cars.** Given two phones racing, when one drives, then the other shows a see-through car with the name moving, and the first shows nothing of its own twice.
- **The menu does not pause.** Given a live race, when a player taps the pause button, then the panel reads "Race is live", the other player's car keeps moving behind it, their own car gets no input, and Resume closes the panel with the race unbroken.
- **Leave mid-race.** Given 3 racing, when one confirms "Leave the race?", then they are on the menu and the other two are told and keep racing.
- **Results.** Given two finish and one leaves, then the panel lists the two times in order and the leaver is not listed; Back to lobby returns to the room with nobody ready.
- **Nothing recorded.** Given a lobby race, when it is finished, then no best time, ghost or try is stored on the phone or sent to the server, and the 8th-race count is unchanged.
- **Closed lobby.** Given a member in the room, when the host leaves and the lobby closes, then the member sees "The lobby closed" and a Menu button (when members remain, the next host sees the Start button).
- **Server down.** Given the server cannot be reached, when a player taps Multiplayer, then they see "Not available right now" and the menu is unchanged.
- **Solo unchanged.** Given the solo menu, pause menu and finish panel, then they look and work as before (the existing end-to-end tests pass unchanged).
- **Both phones.** The scenarios above run in the Android and iPhone Playwright projects.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js` with two or three browser contexts against a local server on `?test&api=http://localhost:<port>`)
- [ ] `docs/current/multiplayer.md` describes the screens, and `docs/current/racing.md` links to it
- [ ] `public/privacy.html` says that a player's racer name and live position go to the players in the same lobby and are not kept, and `tests/unit/privacy.test.js` holds the line
- [ ] `make check` passes
