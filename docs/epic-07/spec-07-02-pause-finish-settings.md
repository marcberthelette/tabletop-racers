---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-02: pause, finish and settings as panels

**Status:** Complete — 2026-12-18
**Epic:** [[epic-07]]
**Deliverable:** the pause, finish and Settings panels in the same world-themed style: `index.html` and `src/style.css`, over the race lightly dimmed.
**Pass:** later

## Outcome
Pausing, finishing and opening Settings show the same world-themed panel as the menu, smaller, over the race lightly dimmed; on the finish panel the time is the biggest thing.

## Out of scope
New buttons or results, a lap-by-lap table, track pictures, the builder (spec 07-03), changes to what any button does.

## Contract
**Provides:** the finish panel (the time 44 pixels bold, a "New best!" badge) that [[spec-07-09-finish-celebration]] draws confetti behind.

**Needs:** `World.panel` and the shared panel style of [[spec-07-01-menu-panel]]; no new world data. Written after the build, from the code as shipped.

## Business rules
- **The same panel** as [[spec-07-01-menu-panel]]: the world's panel, sized to its content, centred, with the race dimmed about 30% behind it (owner answers #1, #2, #6).
- **Pause:** the title "Paused", then Resume as the main action in the accent colour, and Restart, Settings and Menu as secondary buttons.
- **Finish:** "Finished", the time large, "New best!" as a badge when it is one, then the best lap (lap races) and the best so far; Race again as the main action and Menu as secondary.
- **Settings** (owner answers #7 and #8): the panel holds the title and the setting rows. The preview of the driving buttons stays outside the panel, where the buttons sit in a race, not dimmed. Back is the main action and stays low between the two preview pads, as today; on a short phone (640 by 320, Extra large buttons) the rows scroll inside the panel above the preview.
- **The car behind the panel** (owner answer #10): on pause the view stays still, so nothing jumps on Resume; on finish the view shifts so the car sits beside the panel, as on the menu (07-01 answers #13 to #15), using the same function in `src/game/camera.js`. On finish the view jumps while the panel fades in; on Race again it comes back as after the menu's Race: a jump, or a glide only when "reduce motion" is off and the glide fits inside the countdown (owner answer #11).
- **Everything works as today:** same buttons, same keyboard, focus and tap-guard rules, same pause behaviour.
- **The finish panel ignores taps for its first 300 ms** (owner answer #9), like the menu and Settings, so a tap from crossing the line cannot hit Race again while it fades in.
- **The owner looks first** (owner answer #4): `guarded`, open until the owner has seen it on a phone.

## Decided by the agent
- The panels reuse 07-01's panel properties; no new world data.
- The finish time is 44 pixels bold; the badge is the accent colour with white text, at least 4.5 to 1.
- Main actions use the same style as the menu's Race button, smaller (48 pixels high); secondary buttons are outlined in the panel's border colour.
- The same 150 ms fade and rise, none under "reduce motion".
- The HUD (timer, laps) stays visible above the dim while paused.
- The real driving buttons and the pause button are hidden under the pause, finish and settings panels, as the dark cover hides them today.
- Settings opened from the menu keeps the menu's view behind it, dimmed 30%; opened from the pause menu, it keeps the paused race behind it.
- On a short phone (under 340 pixels high) the panels tighten: smaller padding and gaps, the time at 36 pixels, so the finish panel fits 568 by 320.
- The finish panel is 360 pixels wide at most; the car sits beside it by `menuLayout` with that width. The tab order puts the main action last in the pause panel and first in the finish panel's row, while the screen shows Resume and Race again as the main action.
- Race again and Restart do nothing unless their screen is showing, the same check as 07-01's Race, so a double tap starts one race.
- On the pause panel, Resume sits on its own row at the bottom right, with Restart, Settings and Menu in one row of secondary buttons; Tab follows the reading order.
- On the finish panel, best lap shows only for lap races; the panel may grow by one line when "New best!" shows.
- Main actions are placed so they never overlap where the driving pads sit on short phones.
- The fade plays when the pause and finish panels appear, not when coming back from Settings to the pause panel.
- The builder's save dialog stays dark until 07-03 ships, as 07-01 decided.
- The builder's test drive uses the same pause and finish screens (its button reads "Builder" instead of "Menu"), so it gets these panels too; 07-03 restyles only the builder itself.
- The finish panel's 300 ms guard covers the whole panel, Menu included, and blocks Enter and Space as the menu's guard does; the tap-blocking check gains the finish panel.
- Resume and Race again stay clear of the driving pads on every screen size, so a double tap cannot land on gas.
- Tapping the dim area around a panel does nothing, as the dark cover does today.
- The HUD stays visible behind the finish panel, as on pause.
- Pausing during the countdown shows the panel over the frozen countdown, with no extra handling.
- The next-tile tint and the ghost stay visible under the dim while paused; a Next tile change made in Settings shows at once behind the panel.
- Keyboard focus is cleared when each panel appears, as today, so a held Enter cannot press a button on the panel it opens.
- On a sideways phone the finish panel goes where the shared camera function puts it, moving left like the menu panel when there is no room on the right.
- The Settings panel is centred in the space above the button preview, not on the whole screen.
- The view shifts once the car has stopped at the finish.
- The builder's test drive gets the same finish view shift; its Builder button returns to the builder.
- Back on Settings uses the main-action accent style.
- If the screen changes size while the finish panel shows, the shift is worked out again, as on the menu.
- The pause panel adds no tap guard of its own: the pause button is far from the panel and taps on the dim do nothing.
- Built after 07-01, whose panel style and car-beside-panel camera function this spec reuses.
- The "Missed a tile" message freezes with the HUD above the dim while paused, like the timer.
- In the Settings panel the title stays fixed and only the rows scroll on a short phone.
- On the finish panel, the "Best lap" and "Best so far" labels use the panel's muted colour and the values the text colour.
- A pause from turning to portrait or hiding the tab shows the same pause panel; the turn-your-phone notice stays on top.
- Settings opened from the menu does not move the view again; the car may sit under the Settings panel there.
- The "New best!" badge contrast (white on the accent) is covered by 07-01's contrast unit test; no new test.
- The pause panel is wide enough for Restart, Settings and Menu on one row with 44-pixel targets at 568 by 320.
- The browser tests also run at 568 by 320 (iPhone SE held sideways), as 07-01's do.
- Pausing during the glide back after Race again stops the glide and jumps to the car, as 07-01 decided for the menu's Race.
- The finish-guard browser test finds the screen through the `window.__game` test hook, not a fixed wait.
- `docs/current/racing.md` and `settings.md` describe the panels; A-025 already covers them.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Panel look | A cream card: dark text, rounded corners, soft shadow |
| 2 | How much shows behind | Lightly dimmed, about 30% |
| 4 | Owner looks first | Yes: `guarded`, waits for the owner's look on a phone |
| 6 | Other worlds | The panel matches the world, from the world's data |
| 7 | Settings button preview: inside or outside the panel | Outside, where the buttons sit in a race, not dimmed |
| 8 | Back on a short phone | Stays low between the preview pads; the rows scroll inside the panel |
| 9 | Finish panel tap guard | Yes, 300 ms, like the menu and Settings |
| 10 | The car behind the pause and finish panels | Pause: the view stays still. Finish: the view shifts so the car sits beside the panel, as on the menu |
| 11 | Finish view: jump or glide, and on Race again | Jump at the finish; on Race again, as after the menu's Race |

## Acceptance scenarios
- **Pause panel.** Given a paused race on both emulated phones, when the pause menu shows, then it is a panel smaller than the screen, the race shows around it, and Resume is the accent-coloured main action (browser test).
- **Finish panel.** Given a finished race with a new best, when the finish screen shows, then the time is the largest text in the panel and "New best!" is a badge (browser test).
- **Settings panel.** Given Settings from the menu and from the pause menu, when it shows, then its rows are in the panel, the button preview is outside it at the bottom of the screen, not dimmed, and Back sits between the preview pads (browser test).
- **Short phone Settings.** Given a 640 by 320 screen with Extra large buttons, when Settings shows, then the page does not scroll, the rows scroll inside the panel and Back and every row button are at least 44 pixels (browser test).
- **Finish tap guard.** Given a race just finished, when Race again is tapped within 300 ms of the finish panel showing, then nothing happens; tapped after, a new race starts (browser test).
- **Car beside the finish panel.** Given a finished race on both emulated phones, when the finish panel shows, then the car's position on screen is outside the panel; given a pause, the view does not move (browser test).
- **Works as before.** Given the pause, finish and settings screens, when every button and key is used, then each does what it did before (existing browser tests pass).
- **Owner's look.** Given the pull request, when the owner has seen it on a phone, then they approve it before it merges (owner check).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The owner has seen it on a phone and approved it
- [x] [[racing]] and [[settings]] in `docs/current/` describe the panels
- [x] `make check` passes
