---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
---
# Spec 15-09: the spectator's buttons and whole-track view

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room and live race)
**Deliverable:** frontend: the Spectate button in the room, the Join screen's "Watch only" choice, the member rows, and the spectator's race view

## Outcome
A member taps Spectate in the room and is no longer asked to be ready. When the race starts, a spectator has no buttons and sees the whole track with every car on it.

## Out of scope
- The rules, which are in [[spec-15-08-spectators-backend]].
- The look of the cars (see [[spec-15-03-looks-in-race]]).

## Contract
- **Needs from [[spec-15-08-spectators-backend]]:** `spectate` { `on` } and `join` with `spectate` true (sent); `state.members` items with `spectating`; `start` lists racers only; `results` lists racers only.
- **Needs:** the room from [[spec-14-03-lobby-screens]] and the race from [[spec-14-04-live-race]]; the Map button of [[spec-15-04-map-window]] and the title-row buttons of [[spec-15-07-room-buttons-leave]] (built first); the names setting of [[spec-15-01-names-setting]] and the car looks of [[spec-15-03-looks-in-race]].
- **Provides:** none.

## Business rules
- Join screen: a "Watch only" choice, off by default, sits under the code. When it is on, the Join button sends `join` with `spectate` true and the phone's racer name, as a racer's join does; there is no name field. The lobby then opens as a spectator room, with no Ready button.
- Watch view: a spectator's room shows the lobby code, the track and laps, and the members, with no Ready button. The race view for a spectator draws each car's name at the size chosen in [[spec-15-01-names-setting]].
- Room: a "Spectate" button, for every member except the host, shows in the room's action row. For a spectator it reads "Race" and sends `spectate` with `on` false. Its tap target is at least 44 pixels high.
- Room: a spectator's member row shows "Spectating" in place of Ready or Not ready. Their Ready button is not shown.
- Room: the host's Start waits on racers only; the "Waiting for <names>" text lists racers who are not ready, never spectators.
- Race, for a spectator: no buttons on screen and no HUD (no lap, place or pause), but the start lights show. The camera fits the whole track, and every car is drawn, with its name as set in [[spec-15-01-names-setting]].
- Race, for a spectator: a tap anywhere, or Esc, opens the "Leave the race?" question, as the racer's Menu does, and Leave returns to the menu.
- Race, for a spectator: names keep the on-screen size a racer sees; they do not shrink with the whole-track view.
- Race, for a spectator: the screen is kept awake, with the browser's wake lock where it exists.
- A `start` that arrives while a spectator is still on the results closes them and shows the new race.
- Room: when only spectators have joined the host, it reads "Waiting for someone to race".
- Race, for a spectator: no finish is sent; the race ends for them with `results`.
- After `results`, a spectator sees the results as a racer does, with Back to lobby and Menu. These are the only buttons shown to a spectator, and only once the race has ended.

## Decided by the agent
- "Watch only" is off by default; an empty name for a spectator is shown as "Spectator".
- The way out during the race is a tap or Esc, since the owner asked for no buttons; it asks "Leave the race?" first.
- The whole-track camera fits the track with a margin of one tile on each side, and it does not follow any car.
- Spectators see the result list without a result of their own.
- A spectator's room keeps Map (with Suggest), Settings, Account, Leave and Race; "no buttons" is about the race.
- Spectate and Race are disabled until the next `state`, so a double tap sends one message.
- After Back to lobby a spectator is still a spectator, as `state` says.
- A spectator has no car and sends no `pos` or `finish`; the driving keys and P do nothing.
- An open "Leave the race?" closes when results arrive, so a late tap does not drop them from the lobby.
- Other cars look, dim and freeze as a racer sees them.
- The view fits the track's bounds, refits on resize, and shows "Turn your phone" in portrait.
- With a track the phone cannot read, spectating is allowed, and the start shows "Update the game" as now.
- "Watch only" is off again each time Join opens.
- A spectator is a member whose ID is not in `start.members`; `src/live.js` gets `spectate(on)`, and `join` gets a `spectate` argument.
- Portrait or a hidden tab never opens the pause panel for a spectator, since it has buttons.
- Taps are ignored for 300 ms after "Leave the race?" opens, so a double tap cannot also confirm it.
- A tap and Esc also work during the start lights.
- The wake lock is taken at the start, taken again when the tab becomes visible, and released at the results or on leaving.
- A countdown cancelled for too few racers returns a spectator to the room, as it does a racer.
- The spectator's results hide the own-time line.
- "The lobby closed" and "Connection lost" keep their Menu button, even mid-race.
- The server is updated before `make publish`: an old server would treat a watch-only join as a racer.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Phones have no Esc. How does a spectator leave mid-race? | A tap anywhere asks "Leave the race?". |
| 2 | Do names shrink with the whole-track view? | No. |
| 3 | Does a spectator see the start lights? | Yes. |
| 4 | What name does a watch-only join send? | The phone's racer name. |
| 5 | Is a spectator's screen kept awake? | Yes, where the browser allows. |
| 6 | What does the host see when only spectators have joined? | "Waiting for someone to race". |
| 7 | The host starts again while a spectator is on the results. What happens? | The results close and they watch the new race. |

## Acceptance scenarios
- **Spectate from the room.** Given Cleo is in the room not ready, when she taps Spectate, then her row shows "Spectating", she is not required to be ready, and Start for the host is allowed once the racers are ready.
- **Back to racing.** Given Cleo is spectating, when she taps Race, then her row shows "Not ready".
- **No buttons in the race.** Given Cleo spectates and the race starts, then no button and no HUD is shown, and the whole track is in view.
- **Cars move on the whole track.** Given Ben and Dan race, when the race is running, then both cars are visible on Cleo's screen as they move.
- **Esc asks to leave.** Given Cleo spectates, when she presses Esc during the race, then "Leave the race?" shows; Leave returns her to the menu.
- **Join as a spectator.** Given a player who is not in a lobby, when they tap Multiplayer, Join, type the code, turn on Watch only and tap Join, then the room opens as a spectator room with no Ready button, and no name was asked for.
- **Watch the race as a spectator.** Given a spectator, when the race starts, then the whole track is in view with every car and its name, and no button is shown.
- **Results after the race.** Given the race ends, when Cleo is spectating, then the results show with Back to lobby and Menu.
- **Leave by tapping.** Given Cleo spectates on a phone, when she taps the screen during the race, then "Leave the race?" shows.
- **Start lights.** Given Cleo spectates, when the race starts, then she sees the start lights and no other HUD.
- **Only spectators.** Given Ana hosts and everyone else spectates, then Ana reads "Waiting for someone to race".
- **The next race.** Given Cleo is still on the results, when the host starts again, then the results close and Cleo sees the new race.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`, `e2e/live-race.spec.js`).
- [ ] `make check` passes.
