---
type: epic
status: Specified
epic: "37"
updated: 2026-12-30
---
# Epic 37: themes

**Status:** Specified — 2026-12-30
**Kind:** Feature

## Goal
A player picks how the table and their car look, from every art theme made so far: 11 track themes (today's kitchen and the 10 in `themes/worlds/`) and 21 car themes (today's car and the 20 in `themes/cars/`), with the car's colours, on one screen opened from the Account screen. A theme changes drawing only, never driving or times.

## Specs, in build order
1. [[spec-37-01-style-server]]: the car theme kept with the account and shown to the lobby.
2. [[spec-37-02-car-themes]]: the car drawn in any theme, its files loaded only when needed.
3. [[spec-37-03-track-themes]]: the table and track drawn in any theme.
4. [[spec-37-04-theme-screen]]: the screen that picks the track theme, car theme and colours.

## Answered by the owner
The request: the player can change the theme of the track and of their car in the account menu: track theme, car theme, then car colors; all the themes made are allowed, cycled with previous and next arrows or a combo list.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Where do the choices go? | The Car row on the Account screen opens one screen: track theme, car theme, colours; themes cycle with arrows and a live preview; guests too |
| 3 | What are the colour choices on a themed car? | Today's car ("Classic") keeps its 4 patterns; a themed car has body colour, second colour and its design on or off. Today's kitchen is "Classic" too |
| 4 | Do other players see my car theme? | Yes; the track theme stays each player's own |
| 5 | Do the themes follow the account to another phone? | The car theme yes, with the colours; the track theme stays on the phone |
| 6 | The sample track each world theme carries? | Left out of this epic |

## Out of scope
New art, the themes' sample tracks, themed menus, buttons, start lights and confetti, new worlds with their own handling, and tracks that remember a theme.
