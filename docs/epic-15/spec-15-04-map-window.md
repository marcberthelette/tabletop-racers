---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
---
# Spec 15-04: the map window in the lobby

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room)
**Deliverable:** frontend: the room's Map button and the Map window, in the game's default design (the menu's own look, as the owner chose on 2026-12-19; not the mockup's).

## Outcome
The room no longer shows Track and Laps steppers. It shows one Map button with the current map and laps. Tapping it opens a Map window, where the host picks the map and laps and sets them for the lobby. A guest can open the same window and pick a map to suggest (completed by [[spec-15-06-suggestion-screens]]).

## Out of scope
- The suggestion badge, the host's Accept and Decline, and the guest's result line ([[spec-15-06-suggestion-screens]]).
- The Settings and Account buttons and the leave question ([[spec-15-07-room-buttons-leave]]).
- Options other than laps.

## Contract
- **Uses, as built:** `track {track, laps}` from [[spec-14-01-lobby-rules]] (host only; clears everyone's ready).
- **Uses:** `suggest {track, laps}` from [[spec-15-05-map-suggestions-backend]] for a guest. That spec is built before this one, so the button works from the start.
- **Provides:** the Map button and window, to [[spec-15-06-suggestion-screens]], [[spec-15-07-room-buttons-leave]] and [[spec-15-09-spectator-screens]]; this spec adds `client.suggest` to `src/live.js`.
- **Track list:** the menu's list of tracks (built-in loops and the player's own tracks), read the same way the menu reads it.

## Business rules
- The Map button shows the track name and laps on one line ("Oak Loop · 3 laps"); a long track name is cut with "…", never the laps (as the menu's Race button).
- The Map window is a panel in the game's default look (the menu's panel, [[spec-07-01-menu-panel]]), over the dimmed room. Its title row has a back arrow; Back and Esc close it without change.
- Host: the window lists the tracks and a laps stepper from 1 to 5. Only "Set this map for the lobby" sends `track`; nothing is sent while choosing.
- Guest: the same list and stepper, and a "Suggest to host" button that sends `suggest`.
- A track this game cannot read is listed with "Update the game to race this"; its Set and Suggest buttons are off.
- The button is shown to every member, host or not.
- Set with the map and laps unchanged closes the window and sends nothing, so nobody's Ready is cleared.
- When the lobby's map is not on this phone, the list has a preselected "Shared track" row, so the host can change the laps only. If the map cannot be read, Set and Suggest are off.
- The window stays open and keeps the choice when others join or ready, or when you become host; its buttons follow your role. A race start or the lobby's end closes it.

## Decided by the agent
- The window uses the game's default design and the menu's track list; laps only, 1 to 5.
- The owner chose the default design for map selection on 2026-12-19, so the mockup's window layout is not used.
- Set closes the window; Suggest keeps it open, where [[spec-15-06-suggestion-screens]] shows the result.
- The window opens with the lobby's current map and laps selected, and lists only finished loop tracks, as the shipped steppers do.
- The room keeps "Update the game to race this" with Ready off for a map it cannot read; the Map button is off once the countdown starts.
- A long list scrolls inside the panel, with 44-pixel targets and no page scroll.
- Tests use built-in track names (other names are renamed at load), and the shipped tests that tap the old steppers are rewritten to use the window, checking the same things.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | The Suggest button needs spec 15-05. What order? | Build 15-05 first and ship the button on. |
| 2 | The lobby's map is not on this phone. What shows? | A "Shared track" row, laps only; buttons off if unreadable. |
| 3 | Does Set with nothing changed clear everyone's Ready? | No: it just closes. |
| 4 | What happens to an open window when others join or the race starts? | It stays open; a race start or the lobby's end closes it. |

## Acceptance scenarios
- **Host sets a map.** Given Ana is host of a lobby on Oak Loop with 3 laps, when she taps Map, picks Nasty Donut v2, sets 2 laps and taps Set, then the room's Map button shows "Nasty Donut v2 · 2 laps" and Ready is cleared for everyone.
- **Choosing sends nothing.** Given the host has picked a track but not set it, when she taps Back, then the room still shows Oak Loop and no message is sent.
- **Guest suggests.** Given Ben is a guest, when he taps Map, picks Nasty Donut v2 and taps Suggest to host, then a `suggest` is sent and the room is unchanged.
- **Unreadable track.** Given a track this game cannot read, when it is selected, then "Update the game to race this" shows and Set and Suggest are off.
- **Set with no change.** Given the window is open and nothing was changed, when the host taps Set, then the window closes, nothing is sent and Ready is unchanged.
- **A map not on this phone.** Given the lobby's map is not in the host's list, when she opens Map, sets 2 laps and taps Set, then `track` is sent with the same map and 2 laps.
- **It stays open.** Given the window is open with a track picked, when another member taps Ready, then the window stays open with the same pick.
- **The race closes it.** Given a guest has the window open, when the race starts, then the window closes.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`).
- [ ] `make check` passes.
