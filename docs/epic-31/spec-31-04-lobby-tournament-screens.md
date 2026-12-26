---
type: spec
status: Complete
epic: "31"
updated: 2026-12-26
---
# Spec 31-04: tournament with friends

**Status:** Complete — 2026-12-26
**Epic:** [[epic-31]]
**Pass:** first
**Deliverable:** frontend: the tournament in the friends' room and its results
**Guarded:** no

## Outcome
Friends in a room race a tournament: the host sets it up, everyone sees the standings between races, and a winner is named.

## Out of scope
Rejoining, computer cars, ordinary-room changes.

## Contract
Needs: [[spec-31-03-lobby-tournament-server]] gives `leg`, `tournament`, `state.tournament`, `old_game` and `hello.tournaments`. [[spec-31-02-solo-tournament]] gives the setup screen (without Opponents and Level) and the standings list. [[spec-31-01-tournament-rules]] gives `pointsFor`.

Provides: nothing to another spec.

## Business rules
- The game's `hello` carries `tournaments: 1`.
- The host has a "Tournament" button beside Change track, shown only when `state` has the `tournament` field and no tournament is running. It opens the setup; "Set for the room" sends the legs, then `tournament`.
- **The room** of a tournament shows "Tournament · Race 2 of 4", the race's track and drawing, and the standings, in the place of the suggestions. Change track, Suggest and the laps control are off or hidden, since the server ignores them; Spectate is hidden once it has started (`standings` not empty). Before race 1 the standings say "No points yet". Ready and Start work as today.
- The host has "End tournament", which asks first, until the tournament is done.
- **Done:** the room's ordinary buttons and the Tournament button return, and the final standings stay until the next pick. If it ended between races because others left, the room says "Winner: <name>", with no confetti.
- The setup closes if the host changes or the lobby ends, as the track picker does. Setting up from a room leaves the saved Opponents and Level.
- **Results** of a tournament race show each racer's points gained and the standings below; Back to lobby returns to the room.
- **The end:** the results of the last race name the winner over the final standings, with confetti on the winner's phone. The `state` with the new standings follows `results`, so the screen redraws on it and only then names the winner, who is the top of the standings even if shown as left.
- Points gained are `pointsFor(last, standings.length)`; a row's `place` is its place in the list and `you` the matching id.
- A racer who left shows as "left" in the standings.
- `old_game`, or a `leg` refused `bad_track`, says "Someone needs to update the game". A join refused `started` reads as today.
- Racer names are set as text.
- Leaving asks "Leave the lobby?" as today, and adds that the player cannot rejoin the tournament.

## Decided by the agent
- Tournament collision, Hits and Skid are the room's own choices, changeable between races as today.
- The next race is not started by a timer: the host taps Start when all are ready.
- A lobby race keeps no time, in a tournament too, as today.
- A done tournament's room is headed "Tournament over" and names the winner, however it ended, until the next pick.
- Ending a tournament asks "End the tournament?" (End or Cancel).
- "You cannot rejoin the tournament" is added to the leave question only once race 1 has started: before that the player can rejoin.
- On the results, each row of the race's times also shows the points it gained.

## Acceptance scenarios
- **Full run.** Given two phones and a real server, when the host sets 4 drawn races of 1 lap and both drive them, then both see the same standings after each and the same winner.
- **Old server.** Given a `state` with no `tournament` field, then no Tournament button shows.
- **End early.** Given race 2 to come, when the host confirms End tournament, then both rooms are ordinary rooms again.
- **Late.** Given a started tournament, when a third phone joins to race, then it is told the race has started.
- **Fits.** Given a 568 by 320 phone and 8 racers, then the standings scroll and Ready, Start and Leave stay reachable.

## Definition of done
- [x] Each scenario passes as a test, written first, on both phones
- [x] `docs/current/` ([[multiplayer]]) describes it
- [x] `make check` passes

## Status notes
- Not tried on real phones against the live server; the owner accepted this at the close of [[epic-31]] (2026-12-26).
- The browser tests were written before the screens but first run after them.
