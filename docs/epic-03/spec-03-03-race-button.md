---
type: spec
status: Specified
epic: "03"
updated: 2026-12-13
---
# Spec 03-03: a clear Race button

**Status:** Specified — 2026-12-13
**Epic:** [[epic-03]]
**Pass:** later

## Outcome
On the menu, the way to start racing is obvious at a glance: one big coloured button that says what it will start. The builder's Race button looks the same.

## Out of scope
A restyle of the rest of the menu or of other screens, tapping a track to start it straight away, a track preview, changes to the finish or pause screens.

## Business rules
- **One main action** (owner answer #5): the menu has one big coloured "▶ Race" button at its bottom right, inside the safe area. It is the largest button on the menu and the only one in colour.
- **It names the choice:** under "▶ Race", a second line says what it starts: the track's name, then " · 3 laps" (or 1 lap, 2 laps…) for a lap track. It updates as soon as the track or laps change.
- **Unfinished track:** with an unfinished saved track chosen, the button is disabled and its second line reads "Unfinished track".
- **Secondary actions:** Edit, Copy, Delete track and New track stay on the menu and work as before, drawn smaller and plainer than Race, so they read as secondary.
- **The builder's Race** uses the same colour and "▶ Race" label; it stays disabled until the track is valid, as today.
- Tapping anywhere on the button starts the race, on `pointerdown`, as today.

## Decided by the agent
- The colour is the toy car's red, darkened if needed so the white text has at least 4.5 to 1 contrast; disabled, it is grey at half opacity.
- The menu's Race button is at least 64 pixels tall and 200 wide; the builder's keeps its place but takes the colour and label.
- Secondary buttons are 44 pixels tall with smaller text; New track sits with Edit, Copy and Delete track in one row.
- A lap track shows "1 lap" for one and "N laps" otherwise; an A to B track shows only its name.
- The track and laps choices keep their current look: chosen is white, the rest outlined.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 5 | Play button | One big coloured "▶ Race" at bottom right naming the choice ("Short loop · 3 laps"); Edit, Copy, Delete and New become secondary; the builder's Race matches |

## Acceptance scenarios
- **Obvious.** Given the menu on both emulated phones, when it opens, then the Race button is the largest button on screen, sits at the bottom right inside the safe area, and reads "▶ Race" and "Short loop · 3 laps" (browser test).
- **Follows the choice.** Given the menu, when "A to B" is chosen, then the second line reads "A to B"; when "Long loop" and 1 lap are chosen, it reads "Long loop · 1 lap" (browser test).
- **Unfinished.** Given an unfinished saved track is chosen, when the menu shows it, then Race is disabled and reads "Unfinished track" (browser test).
- **Starts the race.** Given the menu, when Race is tapped, then the countdown starts on the chosen track and laps (browser test, as today).
- **Readable.** Given the Race colour, when its contrast with white is measured, then it is at least 4.5 to 1 (unit test).
- **Builder matches.** Given a valid track in the builder, when it shows, then its Race button has the same colour and "▶ Race" label (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]] and [[builder]] in `docs/current/` describe the new Race button
- [ ] `make check` passes
