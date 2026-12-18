---
type: spec
status: Complete
epic: "03"
updated: 2026-12-18
---
# Spec 03-02: settings

**Status:** Complete — 2026-12-13
**Epic:** [[epic-03]]
**Deliverable:** the Settings screen in `src/ui/settings.js` and its storage (`createSettings` in `src/storage.js`): the size of the driving buttons and whether they show.
**Pass:** later

## Outcome
From the menu or the pause menu, a player opens Settings and makes the on-screen driving buttons bigger or smaller, or chooses whether they show at all. The choice is kept on this device.

## Out of scope
Any other setting (sound, laps by default, key mapping), moving the buttons around the screen, settings that follow the player to another device.

## Contract
**Provides:** `createSettings(open)`, with the button sizes `SIZES` (52, 64, 80 and 96 CSS pixels) and the `CONTROL_MODES` (`auto`, `always`, `never`), kept on this device under the `tabletop-racers:` prefix. Later specs add their own settings to the same screen.

**Needs:** [[spec-03-01-keyboard]] for the rule it overrides. Written after the build, from the code as shipped.

## Business rules
- **Where:** a Settings button on the menu and on the pause menu opens the settings screen. Back returns to the screen it came from. Opened from the pause menu, the race stays paused and comes back on the pause menu.
- **Button size** (owner answer #4): Small, Normal, Large, Extra large. Normal is today's size and the default. It applies to the four driving buttons only; the pause button and menus keep their size.
- **On-screen controls** (owner answer #3): Auto, Always, Never. Auto is the default and follows [[spec-03-01-keyboard]]: buttons on a touch screen, none on a PC. Always shows them on any device; Never hides them on any device.
- A change shows at once: the settings screen shows the four driving buttons at the chosen size, and they are that size when the race resumes.
- Settings are kept on this device and come back the next time the game opens. When storage is off, full or broken, the defaults are used and nothing shows an error.
- **By keyboard** (owner answer #14): Tab and Enter work the settings screen's buttons, as on the menu ([[spec-03-01-keyboard]]). Esc means Back, to the screen that opened it; it never resumes the race directly. P and Enter alone do nothing there.
- Every size keeps the touch rules of the style guide: at least 44 by 44 CSS pixels, inside the safe area, and left and right pads never overlap on a phone in landscape.

## Decided by the agent
- Sizes are 52, 64, 80 and 96 CSS pixels across, with the gap between buttons growing in step (10, 12, 14 and 16 pixels).
- Each setting is a row of choice buttons (like the laps on the menu), not a slider: easier to hit on a phone.
- The settings screen shows a preview of the four driving buttons at the bottom, where they sit in a race, drawn whatever the On-screen controls choice is, so the size can be judged.
- The Settings button on the menu is a gear (⚙) at the top right, labelled "Settings" for screen readers; on the pause menu it is a "Settings" button beside Restart.
- Never on a phone is allowed: a phone with a keyboard attached can then race without the buttons in the way.
- A setting that cannot be read (an unknown value) falls back to its default on its own; the other setting is kept.
- Every held driving button and key is let go when settings opens and when it closes, so gas can never stay on after resume, even when Never hid a button under a finger. (Not on every pause: [[spec-03-01-keyboard]] keeps a control held through a pause, and an existing test needs it.)
- Taps are ignored for 300 ms after any screen change, so a second tap on Back never lands on the pause menu's Menu or Restart.
- Each change reads the saved settings, changes one value and writes them back at once, as saved tracks do, so two open tabs never undo each other's other setting; an open tab sees the other's change on its next load.
- When settings cannot be saved, the choice still applies until the game closes, with no error; the defaults return on the next open.
- Auto is checked again on resume, so a change made from the pause menu shows at once.
- Tapping Settings twice opens it once; choosing the value already chosen saves nothing.
- The builder's test drive gets the same Settings button on its pause menu; Back returns to that pause menu.
- Turning to portrait or hiding the tab while on settings shows "Turn your phone" as today; a race opened from the pause menu stays paused.
- The preview buttons light up when touched and drive nothing.
- On the Pixel 7 and the iPhone 14 the settings rows fit between the heading and the Extra large preview; if a phone is shorter, they scroll inside their own box and the page never scrolls.
- Saved sizes are only ever one of the four steps, so no value, even one edited by hand, can go under 44 pixels or outside the safe area.
- The 300 ms tap guard applies only to the settings screen and the screen it returns to; the driving and pause buttons stay exempt, keeping feedback within one frame.
- Esc and P are ignored for the same 300 ms after settings closes, so a quick double Esc never goes Back and resumes in one go.
- Settings are one entry with a format version, `{ v: 1, size, controls }`, under `tabletop-racers:settings` (A-012, A-016).
- The screen is page elements in `src/ui/` (A-010); the size is a CSS custom property on the two driving pads only, so the pause button and menus never pick it up.
- The chosen value in each row is marked with `aria-pressed`, as the laps row is.
- The keyboard hint shows exactly when the driving buttons are hidden, whatever the reason (owner answer #11 in [[spec-03-01-keyboard]]).
- `docs/current/racing.md` adds Settings to the pause menu's buttons.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 3 | PC or phone | Auto, Always, Never, with Auto by default |
| 4 | Button size | Small, Normal (today's), Large, Extra large; shown at once, also from the pause menu; saved on this device |
| 14 | What does the keyboard do on the settings screen? (review round 1) | Tab and Enter work its buttons; Esc means Back to the screen that opened it, never resuming the race; P and Enter alone do nothing |

## Acceptance scenarios
- **From the menu.** Given the menu, when Settings is tapped, then the settings screen shows with Normal and Auto chosen; when Back is tapped, the menu shows (browser test).
- **From the pause menu.** Given a paused race, when Settings is tapped and then Back, then the pause menu shows and the race timer has not moved (browser test).
- **Bigger buttons.** Given the settings screen, when Extra large is chosen and the race is resumed, then the driving buttons are 96 pixels across, inside the safe area, and the pads do not overlap, on both emulated phones (browser test).
- **Kept.** Given Large was chosen, when the game is reloaded, then Settings shows Large and the race buttons are 80 pixels across (browser test).
- **Always on a PC.** Given a desktop browser with no touch screen and Always chosen, when a race starts, then the driving buttons show and there is no keyboard hint (browser test).
- **Never on a phone.** Given an emulated phone and Never chosen, when a race starts, then the driving buttons are hidden and the keyboard hint shows (browser test).
- **Keyboard.** Given settings opened from the pause menu, when Tab reaches Large and Enter is pressed, then Large is chosen; when Esc is pressed, the pause menu shows and the race is still paused; Enter alone and P do nothing on settings (browser test).
- **No stuck gas.** Given gas held when the race is paused, when settings is opened, Never chosen and the race resumed, then the car is not on gas (browser test).
- **No double tap through.** Given settings opened from the pause menu, when Back is tapped twice quickly, then the pause menu shows and the race is neither restarted nor left (browser test).
- **Broken storage.** Given saved settings that cannot be read, or storage that throws, when the game opens, then it uses Normal and Auto and shows no error (unit test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] A new `docs/current/settings.md` describes the screen; [[driving]] links to it
- [x] `make check` passes
