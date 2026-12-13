---
type: spec
status: Specified
epic: "03"
updated: 2026-12-13
---
# Spec 03-02: settings

**Status:** Specified — 2026-12-13
**Epic:** [[epic-03]]
**Pass:** later

## Outcome
From the menu or the pause menu, a player opens Settings and makes the on-screen driving buttons bigger or smaller, or chooses whether they show at all. The choice is kept on this device.

## Out of scope
Any other setting (sound, laps by default, key mapping), moving the buttons around the screen, settings that follow the player to another device.

## Business rules
- **Where:** a Settings button on the menu and on the pause menu opens the settings screen. Back returns to the screen it came from. Opened from the pause menu, the race stays paused and comes back on the pause menu.
- **Button size** (owner answer #4): Small, Normal, Large, Extra large. Normal is today's size and the default. It applies to the four driving buttons only; the pause button and menus keep their size.
- **On-screen controls** (owner answer #3): Auto, Always, Never. Auto is the default and follows [[spec-03-01-keyboard]]: buttons on a touch screen, none on a PC. Always shows them on any device; Never hides them on any device.
- A change shows at once: the settings screen shows the four driving buttons at the chosen size, and they are that size when the race resumes.
- Settings are kept on this device and come back the next time the game opens. When storage is off, full or broken, the defaults are used and nothing shows an error.
- Every size keeps the touch rules of the style guide: at least 44 by 44 CSS pixels, inside the safe area, and left and right pads never overlap on a phone in landscape.

## Decided by the agent
- Sizes are 52, 64, 80 and 96 CSS pixels across, with the gap between buttons growing in step (10, 12, 14 and 16 pixels).
- Each setting is a row of choice buttons (like the laps on the menu), not a slider: easier to hit on a phone.
- The settings screen shows a preview of the four driving buttons at the bottom, where they sit in a race, drawn whatever the On-screen controls choice is, so the size can be judged.
- The Settings button on the menu is a gear (⚙) at the top right, labelled "Settings" for screen readers; on the pause menu it is a "Settings" button beside Restart.
- Never on a phone is allowed: a phone with a keyboard attached can then race without the buttons in the way.
- A setting that cannot be read (an unknown value) falls back to its default on its own; the other setting is kept.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 3 | PC or phone | Auto, Always, Never, with Auto by default |
| 4 | Button size | Small, Normal (today's), Large, Extra large; shown at once, also from the pause menu; saved on this device |

## Acceptance scenarios
- **From the menu.** Given the menu, when Settings is tapped, then the settings screen shows with Normal and Auto chosen; when Back is tapped, the menu shows (browser test).
- **From the pause menu.** Given a paused race, when Settings is tapped and then Back, then the pause menu shows and the race timer has not moved (browser test).
- **Bigger buttons.** Given the settings screen, when Extra large is chosen and the race is resumed, then the driving buttons are 96 pixels across, inside the safe area, and the pads do not overlap, on both emulated phones (browser test).
- **Kept.** Given Large was chosen, when the game is reloaded, then Settings shows Large and the race buttons are 80 pixels across (browser test).
- **Always on a PC.** Given a desktop browser with no touch screen and Always chosen, when a race starts, then the driving buttons show and there is no keyboard hint (browser test).
- **Never on a phone.** Given an emulated phone and Never chosen, when a race starts, then the driving buttons are hidden and the keyboard hint shows (browser test).
- **Broken storage.** Given saved settings that cannot be read, or storage that throws, when the game opens, then it uses Normal and Auto and shows no error (unit test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] A new `docs/current/settings.md` describes the screen; [[driving]] links to it
- [ ] `make check` passes
