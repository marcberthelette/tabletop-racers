---
type: spec
status: Built — owed: CI's iPhone run
epic: "14"
updated: 2026-12-18
---
# Spec 14-04: the live race

**Status:** Built — owed: CI's iPhone run — 2026-12-18
**Epic:** [[epic-14]]
**Pass:** first: nothing like it is shipped. (The pause menu it changes is shipped; the change is inside a live race only, so no solo player sees anything different.)
**Deliverable:** the live race: the lights, other players' cars, the live-race menu and the results.

## Outcome
When the host starts, everyone gets the start lights at the same moment, drives the same track at the same time and sees the others as live cars with their names. The menu does not pause the race. At the end a results panel lists the order, and everyone returns to the lobby to go again. This spec also turns the Multiplayer button on for every player.

## Out of scope
- The rules, the server and the lobby screens: [[spec-14-01-lobby-rules]], [[spec-14-02-lobby-server]] and [[spec-14-03-lobby-screens]].
- Collision, chat, rejoining after a drop.
- Best times, ghosts, tries, Sync or the boards for a lobby race: none of them is touched.
- Saving the lobby's track on the phone.

## Contract
**Provides:** nothing to other specs; it turns the Multiplayer button of [[spec-14-03-lobby-screens]] on for every player.

**Needs:**
- From [[spec-14-03-lobby-screens]]: `onStart(start, state)`, the hook this spec fills in, called with the server's `start` message and the last `state`; `getClient()` for the one open client and, on it, `on("state" | "pos" | "finished" | "results" | "closed" | "lost", handler)`, `sendPosition`, `finish`, `leave` and `client.offset`; and `showRoom(state)`, which Back to lobby calls with the last `state`.
- From [[spec-14-01-lobby-rules]]: `toLocal(serverMs, offset)` to turn `start.at` into the phone's clock, and the units of a position.
- From the game: the race and the F1 start lights ([[spec-07-08-f1-start-lights]]), the finish panel and the pause panel ([[spec-07-02-pause-finish-settings]]); with the client mocked by recorded messages, the race and the other cars can be built alone.

## Business rules
- **The start.** On the start message the game shows the usual F1 start lights, timed so the lights match the server's start time on every phone ([[spec-14-01-lobby-rules]], the clock); every member starts from the track's start position.
- **Other cars** are drawn as see-through toy cars, each in the next free colour by join order (the player's own is as today), with the racer name over each. With no collision, cars may overlap. A car is drawn 150 ms behind its last message and moved smoothly between two; a car with no message for 2 seconds is dimmed, and removed when it leaves.
- **The race.** Driving is as today, with no ghost. The HUD adds the player's place among those still racing ("2 / 4") beside the lap count. The player's finish time is sent when they cross the line.
- **The menu in a live race** (owner answer #4). The pause button and Esc show the world's panel with "Race is live" in place of "Paused"; the race and the other players' cars keep moving behind it, the player's car gets no input while it is open and the driving buttons are hidden under it. Resume closes it. Settings opens as today and returns to this panel. There is no Restart and no Leaderboard button. Menu asks "Leave the race?"; leaving tells the server, and the player goes to the menu, leaving the others racing.
- **Results.** When the server sends the results, the finish panel shows place, name and time for each who finished, "Did not finish" for the rest, the player's own row marked, and two buttons: Back to lobby (the main action) and Menu. Back to lobby returns to the room with nobody ready. No best time, "new best" celebration, board, ghost or Sync call is made for a lobby race, and nothing is written to the phone.
- **A dropped connection or a closed lobby mid-race** shows "Connection lost" or "The lobby closed" in a panel with a Menu button; a socket that drops between the results and Back to lobby shows "Connection lost" once, with no retry.
- **Turned on.** The Multiplayer button of [[spec-14-03-lobby-screens]] shows for every player once this spec ships.

## Decided by the agent
- Other cars are see-through at 60% and use the car shape the player has chosen for themselves, not their own car: cars are only a look so far, and sending a car choice is one more thing to send.
- "Race is live" is shown as a line at the top of the panel, in the accent colour; nothing else about the panel changes.
- Results wait 60 seconds after the first finish, as in [[spec-14-01-lobby-rules]]; the finish panel shows "Waiting for others" for a player who has finished until then.
- A lobby race does not count towards the 8th race that offers an Account screen ([[spec-07-07-menu-rework]]).
- Remote cars are drawn by `src/render/` only.
- Speed: remote cars add under 1 ms a frame with 7 of them on a mid phone in the Playwright pixel project (a check holds it); positions use no more than 10 messages a second.
- Back to lobby and Menu on the results panel do nothing on a second tap; a leaving car drops its smoothing buffer.
- The client's own finish time is trusted, which is harmless because no board, best time or ghost is touched (said in `docs/current/multiplayer.md`).

- From review round 1 (nothing open): names are drawn as text by PixiJS, never HTML, cut to the 24-character limit with a dark outline so they read on any track; the lights come from the server's start time alone, so a phone that hears the start late starts the lights late and never skips them; a car appears at its first position, dimmed until a second message gives smoothing two points, and is never extrapolated past its last known point; "Race is live" uses the pause title's accent text style, and Esc and the pause button are one toggle, so panels never stack; the "Waiting for others" timer is cancelled when the results arrive and results after the player left are ignored; a server that cannot be reached when the player taps Multiplayer shows 14-03's "Not available right now", and "Connection lost" is only for a socket that drops after it was open (the server is updated before `make publish`, said in the pull request); positions go on a fixed 100 ms timer, not the frame rate, stopped at finish or leave.

- From review round 1 of the contract rewrite (0 questions): `at` is when the lights go out and the race starts, so the lights begin at `toLocal(at, offset) - 3000` (spec 07-08's lights last 3 seconds); if `start` arrives before `client.offset` is known the game waits for the client's `ready` event and never guesses; a second `start` once the countdown or race runs is ignored, so the lights never run twice; Back to lobby uses the newest `state` seen (the room after the results, nobody ready), so the game listens to `state` all through the race; smoothing uses the phone's arrival time, not the `n` steps; members who left are listed as "Did not finish", as in [[spec-14-01-lobby-rules]].

- From the build (2026-12-18): the race is made at once on the `start` and held until the lights time (the lights board shows dark meanwhile); a live race ignores a turned phone and a hidden tab (the panel opens, the race goes on); the place is worked out from the tile each car is on (its lap counted when it crosses the line, in either direction) since a position carries no lap; other cars show 150 ms late (a number kept in `liverace.js`); a countdown cut short because a member left returns to the room; the speed check is a unit test of the smoothing (under 1 ms a frame for 7 cars) and the drawing is a pool of 7 cars made when the scene is built, so a frame allocates nothing; the 8th-race count and storage are untouched because `finish` is never called for a live race.

## Acceptance scenarios
- **Same start.** Given two phones in a lobby, when the host taps Start, then both show the lights and the race starts on both within 100 ms of each other.
- **Live cars.** Given two phones racing, when one drives, then the other shows a see-through car with the name moving, and the first shows nothing of its own twice.
- **The menu does not pause.** Given a live race, when a player taps the pause button, then the panel reads "Race is live", the other player's car keeps moving behind it, their own car gets no input, and Resume closes the panel with the race unbroken.
- **Leave mid-race.** Given 3 racing, when one confirms "Leave the race?", then they are on the menu and the other two are told and keep racing.
- **Results.** Given two finish and one leaves, then the panel lists the two times in order and the leaver as "Did not finish"; Back to lobby returns to the room with nobody ready.
- **Nothing recorded.** Given a lobby race, when it is finished, then no best time, ghost or try is stored on the phone or sent to the server, and the 8th-race count is unchanged.
- **Early start.** Given a `start` that arrives before the clock offset is known, then the lights wait for it and start at the right moment; given a second `start`, then nothing happens.
- **Newest state.** Given a race that ended, when Back to lobby is tapped, then the room shows the state sent after the results, with nobody ready.
- **Dropped.** Given a race in progress, when the connection drops, then the player sees "Connection lost" and a Menu button.
- **On for everyone.** Given no `?test`, then the menu has a Multiplayer button.
- **Solo unchanged.** Given the solo menu, pause menu and finish panel, then they look and work as before (the existing end-to-end tests pass unchanged).
- **Both phones.** The scenarios above run in the Android and iPhone Playwright projects.
- **Late start.** Given a phone that hears the start after the lights time, then its lights start late and the race still starts with them.
- **One toggle.** Given a live race, when Esc and the pause button are pressed together, then one panel shows.
- **Stalled sender.** Given a car with no message for 2 seconds, then it freezes at its last point and dims; when a message arrives it moves again.

## Definition of done
- [x] Each scenario passes as a test, written first (`e2e/live-race.spec.js` with two or three browser contexts against a local server on `?test&api=http://localhost:<port>`)
- [x] `docs/current/multiplayer.md` describes the race, and `docs/current/racing.md` links to it
- [x] `public/privacy.html` also says that a player's live position goes to the players in the same lobby and is not kept, and `tests/unit/privacy.test.js` holds the line
- [ ] `make check` passes
