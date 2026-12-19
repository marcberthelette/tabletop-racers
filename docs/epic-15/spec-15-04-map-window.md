---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-04: the map window in the lobby

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room)
**Deliverable:** frontend: the room's Map button and the Map window. Validated during design with a mockup: [the room, the host's Map window and the guest's Map window](https://claude.ai/artifact/8ciDVfauh1EpGLekk6fEfu).

## Outcome
The room no longer shows Track and Laps steppers. It shows one Map button with the current map and laps. Tapping it opens a Map window, where the host picks the map and laps and sets them for the lobby. A guest can open the same window and pick a map to suggest (completed by [[spec-15-06-suggestion-screens]]).

## Out of scope
- The suggestion badge, the host's Accept and Decline, and the guest's result line ([[spec-15-06-suggestion-screens]]).
- The Settings and Account buttons and the leave question ([[spec-15-07-room-buttons-leave]]).
- Options other than laps.

## Contract
- **Uses, as built:** `track {track, laps}` from [[spec-14-01-lobby-rules]] (host only; clears everyone's ready).
- **Uses:** `suggest {track, laps}` from [[spec-15-05-map-suggestions-backend]] for a guest. Until that spec is built, a guest's Suggest button is off.
- **Track list:** the menu's list of tracks (built-in loops and the player's own tracks), read the same way the menu reads it.

## Business rules
- The Map button shows the track name and laps on one line ("Oak Loop · 3 laps"); a long track name is cut with "…", never the laps (as the menu's Race button).
- The Map window is a panel in the Settings panel's style, over the dimmed room. Its title row has a back arrow; Back and Esc close it without change.
- Host: the window lists the tracks and a laps stepper from 1 to 5. Only "Set this map for the lobby" sends `track`; nothing is sent while choosing.
- Guest: the same list and stepper, and a "Suggest to host" button that sends `suggest`.
- A track this game cannot read is listed with "Update the game to race this"; its Set and Suggest buttons are off.
- The button is shown to every member, host or not.

## Decided by the agent
- The window reuses the Settings panel style and the menu's track list; laps only, 1 to 5.
- Validation: the mockup above shows the layout before it is built.

## Acceptance scenarios
- **Host sets a map.** Given Ana is host of a lobby on Oak Loop with 3 laps, when she taps Map, picks Nasty Donut v2, sets 2 laps and taps Set, then the room's Map button shows "Nasty Donut v2 · 2 laps" and Ready is cleared for everyone.
- **Choosing sends nothing.** Given the host has picked a track but not set it, when she taps Back, then the room still shows Oak Loop and no message is sent.
- **Guest suggests.** Given Ben is a guest, when he taps Map, picks Nasty Donut v2 and taps Suggest to host, then a `suggest` is sent and the room is unchanged.
- **Unreadable track.** Given a track this game cannot read, when it is selected, then "Update the game to race this" shows and Set and Suggest are off.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`).
- [ ] `make check` passes.
