---
type: spec
status: Specified
epic: "14"
updated: 2026-12-18
---
# Spec 14-03: the lobby screens

**Status:** Specified — 2026-12-18
**Epic:** [[epic-14]]
**Pass:** first: nothing like it is shipped.
**Deliverable:** the socket client (`src/live.js`) and the Multiplayer, Create, Join and lobby screens.

## Outcome
A player taps Multiplayer on the menu, creates a lobby or joins one with a code, sees who is in and who is ready, and taps Ready; the host taps Start once everyone is ready. The race itself, the other cars and the results are [[spec-14-04-live-race]]: until it is built, Start ends on a "Starting..." line.

## Out of scope
- The rules and the server: [[spec-14-01-lobby-rules]] and [[spec-14-02-lobby-server]].
- The start lights, the race, other players' cars, the menu in a live race and the results: [[spec-14-04-live-race]].
- Collision, chat, a join link or QR code, a list of open lobbies, rejoining after a drop.
- Saving the lobby's track on the phone.

## Contract
**Provides** (to [[spec-14-04-live-race]]): `src/live.js` with `connect(url) -> client` and a client that has `create(name, track, laps)`, `join(code, name)`, `ready(on)`, `setTrack(track, laps)`, `start()`, `leave()`, `sendPosition(pos)`, `finish(steps)` and `close()`, and tells the screens through `on(type, handler)` for `state`, `start`, `pos`, `finished`, `results`, `refused`, `closed` and `lost` (the socket dropped). `client.offset` is the clock offset of [[spec-14-01-lobby-rules]] (`offsetFrom` of 3 samples), `null` until known. The screens leave the room and show the race through one call, `onStart(start, state)`, that [[spec-14-04-live-race]] fills in; until it does, they show "Starting...".

**Needs:** the messages of [[spec-14-01-lobby-rules]] and the socket of [[spec-14-02-lobby-server]] (mocked in tests by a fake socket that replays recorded messages); the menu's current track, mode and laps, and the player's racer name.

## Business rules
- **Entry.** The menu gets a Multiplayer button beside Race, with the same size and style. It is shown only when the server can be reached; a failed connection shows "Not available right now" and nothing else changes. Until [[spec-14-04-live-race]] is built the button shows only under `?test`, so no player meets a lobby that cannot race. A to B tracks are off, so only lap tracks can be picked.
- **Create.** Create uses the menu's current track, mode and laps and the player's racer name, and opens the lobby room. The host can change the track and laps in the room while no race is running; the others see the change at once and everyone's ready is cleared by it.
- **Join.** Join asks for the 4-letter code, with letters only, upper case, and Join and Back buttons. A refusal says why in a line: "No lobby with that code", "Lobby is full", "Race already started", "Not available right now".
- **The room.** It shows the lobby code large (to read out loud), the track name and laps, and a row for each member: racer name, a Host mark, and Ready or Not ready. A Ready toggle is the main action for a member. The host's main action is Start, shown disabled with a line "Waiting for <names>" until the rules allow it ([[spec-14-01-lobby-rules]]). Leave asks "Leave the lobby?" and goes back to the menu.
- **The track** a member races comes from the lobby's code and is never saved on their phone. If the code does not read on this phone's game version, the member sees "Update the game to race this" and cannot ready.
- **A closed lobby or a dropped connection.** The player sees "The lobby closed" or "Connection lost" in a panel with a Menu button.
- **Settings and accessibility** work in the room as elsewhere; the panels follow the touch rules in `docs/autoincluded/STYLE_GUIDE.md`.
- **Nothing recorded.** The room touches no best time, ghost, try or Sync call, and nothing is written to the phone.
- **The socket client** is `src/live.js`, the only file in the game that opens a socket; it speaks the contract of [[spec-14-02-lobby-server]] and hands the screens the lobby's state.

## Decided by the agent
- The join code is typed, 4 letters, with the keyboard of the phone; letters not in the code set are not accepted (no I, O or Q).
- The room lists members in join order; the host mark stays on the host, not first.
- The Multiplayer button sits on the menu's main row; its icon is not decided until an owner asks for one.
- Every screen is page elements in `src/ui/lobby.js`; the socket code lives in `src/live.js`.
- Racer names are set as text, never as HTML; the Multiplayer, Create, Join and Ready buttons are disabled while a request is pending, so a double tap sends one; when the host changes the track while a member shows "Update the game to race this", readability is checked again against the new code; messages from a member ID not in the lobby are ignored.
- A create message with the longest track code (39 characters, `MAX_CODE`), the longest name and the other fields stays under the 256-byte `maxPayload` of [[spec-14-02-lobby-server]].
- The privacy page gains the line about names here, and the line about live positions in [[spec-14-04-live-race]].

- From review round 4 (nothing open): the socket address is the Sync calls' host and `api=` override with `ws` or `wss` derived from it; names stay at 24 characters, and a test builds the largest create message (longest code, longest name) to hold it under 256 bytes; laps are clamped to 1 to 5 before sending; Back, the browser's back or a reload in the room counts as Leave (no rejoin); a `refused` answer shows the line for its reason ("none": "No lobby with that code", "full": "Lobby is full", "started": "Race already started", "busy" and "limit": "The server is busy", "ignored": nothing, since a repeat changes nothing, and any other reason: "Not available right now"); the Join code field trims, upper-cases and drops characters outside the code set on paste; the room's ready state always follows the server, never a local guess; a dropped connection in the room shows "Connection lost" at once, with no retry; the "Starting..." line stays until the page is left, since 13-04 replaces it.

## Acceptance scenarios
- **Create and join.** Given two emulated phones, when the first creates a lobby and the second joins with the code, then both rooms list both names and the code.
- **Bad codes.** Given a code that does not exist, a full lobby or a started race, when a player joins, then they see the matching line and stay on the Join screen.
- **Ready gate.** Given a host and one member not ready, then Start is disabled and reads "Waiting for <name>"; when the member taps Ready, then Start is enabled; when a new member joins, then it is disabled again.
- **Track change.** Given a room where the member is ready, when the host changes the laps, then the member sees the new laps and is no longer ready.
- **Unreadable track.** Given a lobby whose track code this phone cannot read, then the member sees "Update the game to race this" and cannot ready; when the host changes to a track it can read, then the line goes.
- **Closed lobby.** Given a member in the room, when the host leaves and the lobby closes, then the member sees "The lobby closed" and a Menu button (when members remain, the next host sees the Start button).
- **Leave.** Given a member in the room, when they confirm "Leave the lobby?", then they are on the menu and the others are told.
- **Server down.** Given the server cannot be reached, when a player taps Multiplayer, then they see "Not available right now" and the menu is unchanged.
- **Hidden for now.** Given no `?test`, then the menu has no Multiplayer button until [[spec-14-04-live-race]] turns it on.
- **Nothing recorded.** Given a lobby in the room, then nothing is stored on the phone and no best time, ghost or try is touched.
- **Solo unchanged.** Given the solo menu, pause menu and finish panel, then they look and work as before (the existing end-to-end tests pass unchanged).
- **Both phones.** The scenarios above run in the Android and iPhone Playwright projects.
- **Reload.** Given a member in the room, when the page is reloaded or the browser's back is pressed, then the server sees a leave and the others are told.
- **Largest message.** Given the longest track code and the longest name, then the create message is under 256 bytes.
- **Code field.** Given a pasted code with lower-case letters, spaces and an I, then the field holds the upper-cased letters in the code set.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js` with two or three browser contexts against a local server on `?test&api=http://localhost:<port>`)
- [ ] `docs/current/multiplayer.md` describes the screens, and `docs/current/racing.md` links to it
- [ ] `public/privacy.html` says that a player's racer name goes to the players in the same lobby and is not kept, and `tests/unit/privacy.test.js` holds the line
- [ ] `make check` passes
