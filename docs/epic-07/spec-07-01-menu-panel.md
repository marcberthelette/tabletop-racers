---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-01: the menu as a panel

**Status:** Complete — 2026-12-18
**Epic:** [[epic-07]]
**Deliverable:** the menu as a cream panel: the world's `panel` data in `src/game/worlds.js`, turned into CSS custom properties by `src/render/tiles.js`, and the menu's layout in `index.html` and `src/style.css`.
**Pass:** later

## Outcome
The menu is a cream card, sized to what it holds and centred over the breakfast table, which stays clearly visible around it. Choosing a track, the laps and racing reads top to bottom, and the Race button sits in the card's corner.

## Out of scope
Track pictures, other worlds' panels, the pause, finish, settings and builder screens (specs 07-02 and 07-03), a new font, sound, any change to what a button does.

## Contract
**Provides:** `World.panel` (`background`, `text`, `muted`, `border`, `accent`, `radius`, `shadow`) as CSS custom properties, the shared panel and dialog styles that [[spec-07-02-pause-finish-settings]] and [[spec-07-03-builder-style]] reuse, and a contrast test on the panel's text.

**Needs:** [[spec-02-05-breakfast-table]] for the world as data and [[spec-02-03-race]] for the menu. Written after the build, from the code as shipped.

## Business rules
- **A panel, not a cover** (owner answers #1 and #2): the menu is one rounded card sized to its content, centred, with a soft shadow. The race scene behind it is dimmed by about 30% only, so the table and car show clearly around it. Behind the menu the view shifts so the car sits in the open space beside the card, not under it (owner answer #13). The card is centred where that leaves room for the car; where it does not (a phone held sideways, such as 664 by 390 or 640 by 320), the card moves to the left and the car sits on its right (owner answer #14). The car is always on the card's right. When Race is pressed the view jumps back to the car; it glides instead only when "reduce motion" is off and the glide fits inside the countdown (owner answer #15).
- **The breakfast look** (owner answer #1): a cream card like a cereal box or paper menu, with dark text.
- **Themed by the world** (owner answer #6): the panel's colours, corners, border and shadow come from the world's data, so a later world brings its own panel (a bar of soap, a sandcastle mould) with no code change.
- **Order inside:** the title at the top; then the track list and the laps; then a line of secondary actions (Edit, Copy, Delete track, New track); the ▶ Race button at the card's bottom right (owner answer #3). On a short phone (640 by 320), Race shares the bottom row with the secondary actions, at its right end (owner answer #7).
- **A steady height** (owner answer #8): the card keeps its height when the chosen track changes; for a track without laps, the laps space stays empty.
- **Dialogs over the menu** (owner answer #9): the delete question and the saves notice show as small cards in the same panel style over the menu, not as a dark full-screen cover. The dialog is shared, so the builder's "Discard changes?" takes the same card style everywhere in this spec (owner answer #11); spec 07-03 need not restyle it. The saves notice card blocks the menu like the delete question: the menu behind is dimmed and cannot be used until the notice is dismissed or the delete is done; Cancel on the delete question leaves it blocked (owner answer #12).
- The settings gear stays at the screen's top right, outside the card.
- **Everything works as today:** every button does the same thing, the 300 ms tap guard stays, and the keyboard and focus rules of [[spec-03-01-keyboard]] carry over.
- **Touch rules:** targets at least 44 by 44 pixels, inside the safe area; the page never scrolls; on a short phone only the track list scrolls, inside the card.
- **The owner looks first** (owner answer #4): the pull request is labelled `guarded` and stays open until the owner has seen it on a phone (`make start WIFI=1`).

## Decided by the agent
- The world's data gets a `panel` entry: `background`, `text`, `muted`, `border`, `accent` (the Race red stays), `radius` and `shadow`. Breakfast: background `0xfbf3e4`, text `0x2b2118`, muted `0x7a6a58`, border `0xe0cfb1`, radius 18 pixels, a soft shadow below. `src/render/tiles.js` turns them into CSS custom properties, as it does for the table today (A-010, A-013).
- A unit test holds the panel text at 4.5 to 1 against the panel background and the muted text at 4.5 to 1 (it is 14 pixels, below WCAG's large-text size), for every world; white text on the accent colour is also held at 4.5 to 1, since the chosen track row is filled with it.
- The card is at most 640 pixels wide, and never wider than the screen minus a margin each side, and the phone's height minus 24 pixels high; padding 20 pixels; the system font, title bold at 26 pixels.
- Tracks are a vertical list of rows, the chosen one filled in the accent colour; laps are one joined row of five buttons labelled "Laps".
- Secondary actions are smaller text buttons in one row with a thin line above them; disabled ones are greyed.
- The dim behind is the world's shadow colour at 30% over the whole screen, under the card.
- The card appears with a 150 ms fade and rise of 8 pixels; with "reduce motion" on, it simply appears.
- Existing browser tests keep passing; their way of finding buttons is not weakened.
- A-025 in `docs/decisions/agent.md` records panels as world data.
- The title stays "Tabletop Racers", bold, at the top of the card.
- The menu message ("Could not delete on this phone", "The list is full…") goes under the action row inside the card; nothing shows when it is empty, as today.
- A long track name in a row is cut with "…", like A-020; the full name stays the button's text for screen readers.
- The " · unfinished" note uses the muted colour instead of 0.7 opacity.
- The fade plays only when the menu screen appears; coming back from Settings does not replay it.
- The 300 ms tap guard starts on every menu appearance, as today, not with the fade (which skips first load and the return from Settings); a tap on the half-faded card is ignored. The gear stays inside the menu section so the guard covers it.
- One Race press starts one race: the existing check that the menu is showing stays, so a double tap or Enter during the fade does nothing more.
- The panel colours reach CSS only as numbers from `src/game/worlds.js`; the test-only world under `?test` already never saves best times, so no new safeguard is needed.
- Tab order follows the reading order: title, tracks, laps, secondary actions, Race; the gear keeps its current place.
- Race keeps its second line with the track and laps (A-020), cut with "…" where the corner is tight.
- A dialog's dim replaces the menu's 30% dim rather than adding to it, so the scene does not go darker under a dialog.
- "Delete it" on the saves notice still asks its question, now over the notice card.
- The saves notice card cannot be used while the delete question shows over it, so "Delete it" cannot be pressed twice.
- `panel` is a required field of `World`, so `tsc` rejects a world without one; the test-only world has its own panel and the contrast test covers it.
- The dim behind the builder's "Discard changes?" is the same 30% world shadow as on the menu.
- The card grows with saved tracks up to its height cap, then the track list scrolls inside it; choosing a different track never changes its height.
- The disabled Race button for an unfinished track is greyed out inside the card, as today.
- The settings gear keeps at least 3 to 1 contrast against the dimmed table, held by the same unit test.
- The fade does not play on first load; it plays only when the player comes back to the menu.
- The menu message line under the actions keeps its space when empty, so the card's height does not change when a message shows.
- The gear cannot be used while the saves notice card shows, like the rest of the menu.
- The car's shift behind the menu is a pure function in `src/game/camera.js` (screen size, card box, car position), with a unit test written first; it is worked out again when the screen changes size.
- If the saves notice is showing when the player comes back from Settings, it stays shown.
- `World.panel` is described in `docs/current/look.md` with the existing world-data line.
- The building pull request is `guarded` because of answer #4; the `World` type change adds no further reason.
- "Reduce motion" is the system's `prefers-reduced-motion` setting; the game adds no setting of its own.
- The panel shadow is stored as numbers (offset, blur, alpha), like the colours, so no world data reaches CSS as raw text.
- There is room for the car when the space right of a centred card is at least the car's size on screen plus a margin; otherwise the card moves left.
- Browser tests also cover 568 by 320 (iPhone SE sideways), as `e2e/builder.spec.js` does: the one bottom row of four actions and Race fits with 44-pixel targets.
- If Pause, Esc or turning to portrait happens during the glide back to the car, the glide stops and the view jumps to the car.
- A double tap on Copy or New track behaves as today; this spec adds no guard.
- Changing the chosen track moves the view behind the menu at once, with no glide, as today.
- The pause, finish and settings screens keep their dark look until 07-02 ships; the owner's phone look (answer #4) covers the two styles side by side.
- A dialog puts back the state that was there before it opened, so after Cancel over the saves notice the menu stays blocked; this keeps the dim and a dialog card from showing twice.
- The saves notice is a dialog like the delete question (spec 03-01): Tab cannot reach the menu behind it, Esc means OK, and Enter on the menu stays ignored while it shows.
- The builder's save dialog stays dark next to the cream "Discard changes?" until 07-03 ships.
- Numbers set while building: the card is 640 pixels at most, 12 pixels clear of the screen edges and of the car; padding 14 by 20 (10 by 14 below 600 pixels wide or 340 high); Race is 200 by 64 pixels (140 by 48 on a narrow or short screen); the track rows 44 high with a 4-pixel gap, at least two rows showing; the glide back to the car takes 0.4 s, easing out; the fade is 150 ms and its marker is removed after 200 ms.
- The car's spot beside the card is the middle of the free space on its right; the card takes only the width left after the car and its margins when it moves left.
- The existing Race button test checked that Race had the largest area; the track rows now run the card's width, so it checks that Race is the tallest button by at least 12 pixels instead.
- The notice's own dim replaces the menu's 30% dim (one layer), as the dialogs do.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Panel look | A cream card like a cereal box or paper menu: dark text, rounded corners, soft shadow |
| 2 | How much shows behind | Lightly dimmed, about 30% |
| 3 | The Race button | Inside the panel, at its bottom right |
| 4 | Owner looks first | Yes: `guarded`, waits for the owner's look on a phone |
| 6 | Other worlds | The panel matches the world, from the world's data |
| 7 | Race on a short phone | Shares the bottom row with the secondary actions, at its right end |
| 8 | Card height when tracks change | Kept; the laps space stays empty for a track without laps |
| 9 | Delete question and saves notice | Small cards in the panel style over the menu, in this spec |
| 10 | Saves notice: inside the menu card or a card over it | A small card over the menu, as answer #9 |
| 11 | The shared dialog in the builder ("Discard changes?") | Restyled everywhere now, in this spec |
| 12 | Does the saves notice card block the menu | Yes, until OK or "Delete it", like the delete question |
| 13 | Where the car shows behind the menu | The view shifts so the car sits beside the card, not under it |
| 14 | No room beside a centred card | The card moves left and the car sits on its right; centred on wider screens |
| 15 | Car's side, and the view when Race is pressed | Car on the right; the view jumps back, gliding only with motion on and inside the countdown |

## Acceptance scenarios
- **A panel.** Given the menu on both emulated phones, when it shows, then the card is narrower than the screen and shorter than it, centred, with the race scene visible on at least two sides (browser test).
- **Car beside the card.** Given the menu on both emulated phones, when it shows, then the car's position on screen is outside the card, on its right; on a phone held sideways the card sits to the left (browser test).
- **Lightly dimmed.** Given the menu, when it shows, then the dim over the scene is 30% opacity (browser test).
- **The breakfast look.** Given the breakfast world, when the menu shows, then the card's background, text and corners are the world's panel values (browser test).
- **Readable.** Given every world, when its panel colours are checked, then text and muted text are at least 4.5 to 1 against the background, and white on the accent at least 4.5 to 1 (unit test).
- **A test world themes it.** Given the test-only world with its own panel colours, when the menu shows, then the card uses them (browser test).
- **Race in the corner.** Given the menu, when it shows, then the Race button is inside the card, at its bottom right (browser test).
- **Works as before.** Given the menu, when each track, laps button, Edit, Copy, Delete track, New track, Race and the gear are used, then each does what it did before (existing browser tests pass).
- **Short phone.** Given a 640 by 320 screen and 20 saved tracks, when the menu shows, then the page does not scroll, the track list scrolls inside the card and every button is at least 44 pixels, and Race is on the bottom row with the secondary actions (browser test).
- **Steady height.** Given a track with laps chosen, when a track without laps is chosen, then the card's height does not change (browser test).
- **Dialog as a card.** Given the menu, when Delete track is pressed, then the question shows as a card in the panel colours, narrower than the screen, with the scene still visible around it (browser test).
- **Discard in the builder.** Given the builder with unsaved changes, when leaving it, then "Discard changes?" shows as a card in the panel colours (browser test).
- **Saves notice blocks.** Given a saved track that cannot be read, when the menu shows, then the notice card shows and menu buttons do not respond until OK is pressed (browser test).
- **Reduce motion.** Given "reduce motion" on, when the menu opens, then it shows with no animation (browser test).
- **Owner's look.** Given the pull request, when the owner has seen it on a phone, then they approve it before it merges (owner check).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The owner has seen it on a phone and approved it
- [x] [[racing]] and [[look]] in `docs/current/` describe the panel
- [x] `make check` passes
