---
type: epic
status: Specified
epic: "03"
updated: 2026-12-13
---
# Epic 03: controls, settings and the table edge

**Status:** Specified — 2026-12-13
**Kind:** Feature

## Goal
The game plays as well on a PC as on a phone, the player can size the on-screen buttons, starting a race is obvious, and the car can fall off the breakfast table.

## Specs, in build order
1. [[spec-03-01-keyboard]]: drive and pause with the keyboard; the on-screen buttons show only on touch screens.
2. [[spec-03-02-settings]]: a settings screen from the menu and the pause menu: button size and when the on-screen buttons show.
3. [[spec-03-03-race-button]]: one big, clear Race button on the menu and in the builder.
4. [[spec-03-04-fall-off]]: no wall at the edge: the car falls off the table and comes back on the road.

All four are later passes: they change what is shipped. 03-02 needs 03-01; 03-03 and 03-04 stand alone.

## Answered by the owner (2026-12-13)
All as the agent recommended.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Scope | The owner's five items only; the broader "look as finished as the breakfast table" stays in [[ideas]] |
| 2 | PC keys | WASD and the arrows drive, by key position (ZQSD on a French keyboard); Z and X stay; Esc or P pauses; Enter starts the race from the menu |
| 3 | PC or phone | The on-screen buttons hide when the main pointer is not a touch screen; settings adds On-screen controls: Auto, Always, Never (Auto by default) |
| 4 | Button size | Four steps: Small, Normal (today's), Large, Extra large; shown at once, also from the pause menu; saved on this device |
| 5 | Play button | One big coloured "▶ Race" at bottom right naming the choice ("Short loop · 3 laps"); Edit, Copy, Delete and New become secondary; the builder's Race matches |
| 6 | Table edge | The grid edge, where the rim is drawn today; the floor shows far below past it; off the road on the table stays slow |
| 7 | Respawn | The middle of the road on the last tile passed, facing the way of the race, at rest; no progress lost |
| 8 | Cost of a fall | Time only: the timer runs through the fall (about 1 s) and the respawn (about 0.5 s) |

## Out of scope
A broader restyle of the menus and screens, remapping keys, gamepads, sound, settings beyond the two named, falling off anything but the table's edge (no holes, no ramps), other worlds.
