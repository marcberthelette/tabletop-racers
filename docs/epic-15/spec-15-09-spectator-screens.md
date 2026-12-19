---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-09: the spectator's buttons and whole-track view

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room and live race)
**Deliverable:** frontend: the Spectate button in the room, the Join screen's "Watch only" choice, the member rows, and the spectator's race view, made to be used with a TV remote from the sofa

## Outcome
A member taps Spectate in the room and is no longer asked to be ready. When the race starts, a spectator has no buttons and sees the whole track with every car on it.

## Out of scope
- The rules, which are in [[spec-15-08-spectators-backend]].
- The look of the cars (see [[spec-15-03-looks-in-race]]).

## Contract
- **Needs from [[spec-15-08-spectators-backend]]:** `spectate` { `on` } (sent); `state.members` items with `spectating`; `start` lists racers only; `results` lists racers only.
- **Needs:** the room from [[spec-14-03-lobby-screens]] and the race from [[spec-14-04-live-race]]; the Map button of [[spec-15-04-map-window]] and the title-row buttons of [[spec-15-07-room-buttons-leave]] (built first).
- **Provides:** none.

## Business rules
- Join screen: a "Watch only" choice, off by default, sits under the code. When it is on, the Join button sends `join` with `spectate` true and the name is optional. The lobby then opens as a spectator room, with no Ready button.
- Remote and keyboard: every button and choice on the Join, room and race screens is reached with the arrow keys and selected with Enter, and Back (Esc) works as on the keyboard. Nothing needs a tap or a pointer. Each focused control shows a clear outline.
- Watch view: the room shows the lobby code, the track and laps, and the members at least 24 pixels high, so it can be read from across a room. The race view for a spectator uses the Big names size from [[spec-15-01-names-setting]] and draws each car's name at that size.
- Room: a "Spectate" button, for every member, shows in the room's action row. For a spectator it reads "Race" and sends `spectate` with `on` false. Its tap target is at least 44 pixels high.
- Room: a spectator's member row shows "Spectating" in place of Ready or Not ready. Their Ready button is not shown.
- Room: the host's Start waits on racers only; the "Waiting for <names>" text lists racers who are not ready, never spectators.
- Race, for a spectator: no buttons on screen and no HUD (no lap, place or pause). The camera fits the whole track, and every car is drawn, with its name as set in [[spec-15-01-names-setting]].
- Race, for a spectator: Esc opens the "Leave the race?" question, as the racer's Menu does, and Leave returns to the menu.
- Race, for a spectator: no finish is sent; the race ends for them with `results`.
- After `results`, a spectator sees the results as a racer does, with Back to lobby and Menu. These are the only buttons shown to a spectator, and only once the race has ended.

## Decided by the agent
- "Watch only" is off by default; an empty name for a spectator is shown as "Spectator".
- The room and race text sizes are set for reading from a sofa: no separate TV mode is detected.
- Esc is the way out during the race, since the owner asked for no buttons; it asks "Leave the race?" first.
- The whole-track camera fits the track with a margin of one tile on each side, and it does not follow any car.
- Spectators see the result list without a result of their own.

## Acceptance scenarios
- **Spectate from the room.** Given Cleo is in the room not ready, when she taps Spectate, then her row shows "Spectating", she is not required to be ready, and Start for the host is allowed once the racers are ready.
- **Back to racing.** Given Cleo is spectating, when she taps Race, then her row shows "Not ready".
- **No buttons in the race.** Given Cleo spectates and the race starts, then no button and no HUD is shown, and the whole track is in view.
- **Cars move on the whole track.** Given Ben and Dan race, when the race is running, then both cars are visible on Cleo's screen as they move.
- **Esc asks to leave.** Given Cleo spectates, when she presses Esc during the race, then "Leave the race?" shows; Leave returns her to the menu.
- **Living room, from the sofa.** Given a TV with no pointer, when the family member chooses Multiplayer, Join, types the code, turns on Watch only and presses Enter on Join, then the room opens as a spectator room, with the code, the track and every member readable from across the room, and no Ready button.
- **Watch the race from the sofa.** Given the TV is a spectator and the race starts, then the whole track is in view with every car and its name, and no button is shown.
- **Results after the race.** Given the race ends, when Cleo is spectating, then the results show with Back to lobby and Menu.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`, `e2e/live-race.spec.js`).
- [ ] `make check` passes.
