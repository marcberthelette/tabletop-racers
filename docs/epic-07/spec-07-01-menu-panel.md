---
type: spec
status: Specified
epic: "07"
updated: 2026-12-13
---
# Spec 07-01: the menu as a panel

**Status:** Specified — 2026-12-13
**Epic:** [[epic-07]]
**Pass:** later

## Outcome
The menu is a cream card, sized to what it holds and centred over the breakfast table, which stays clearly visible around it. Choosing a track, the laps and racing reads top to bottom, and the Race button sits in the card's corner.

## Out of scope
Track pictures, other worlds' panels, the pause, finish, settings and builder screens (specs 07-02 and 07-03), a new font, sound, any change to what a button does.

## Business rules
- **A panel, not a cover** (owner answers #1 and #2): the menu is one rounded card sized to its content, centred, with a soft shadow. The race scene behind it is dimmed by about 30% only, so the table and car show clearly around it.
- **The breakfast look** (owner answer #1): a cream card like a cereal box or paper menu, with dark text.
- **Themed by the world** (owner answer #6): the panel's colours, corners, border and shadow come from the world's data, so a later world brings its own panel (a bar of soap, a sandcastle mould) with no code change.
- **Order inside:** the title at the top; then the track list and the laps; then a line of secondary actions (Edit, Copy, Delete track, New track); the ▶ Race button at the card's bottom right (owner answer #3).
- The settings gear stays at the screen's top right, outside the card.
- **Everything works as today:** every button does the same thing, the 300 ms tap guard stays, and the keyboard and focus rules of [[spec-03-01-keyboard]] carry over. The saves notice and the delete question still show over the menu.
- **Touch rules:** targets at least 44 by 44 pixels, inside the safe area; the page never scrolls; on a short phone only the track list scrolls, inside the card.
- **The owner looks first** (owner answer #4): the pull request is labelled `guarded` and stays open until the owner has seen it on a phone (`make start WIFI=1`).

## Decided by the agent
- The world's data gets a `panel` entry: `background`, `text`, `muted`, `border`, `accent` (the Race red stays), `radius` and `shadow`. Breakfast: background `0xfbf3e4`, text `0x2b2118`, muted `0x7a6a58`, border `0xe0cfb1`, radius 18 pixels, a soft shadow below. `src/render/tiles.js` turns them into CSS custom properties, as it does for the table today (A-010, A-013).
- A unit test holds the panel text at 4.5 to 1 against the panel background and the muted text at 3 to 1, for every world.
- The card is at most 640 pixels wide and the phone's height minus 24 pixels high; padding 20 pixels; the system font, title bold at 26 pixels.
- Tracks are a vertical list of rows, the chosen one filled in the accent colour; laps are one joined row of five buttons labelled "Laps".
- Secondary actions are smaller text buttons in one row with a thin line above them; disabled ones are greyed.
- The dim behind is the world's shadow colour at 30% over the whole screen, under the card.
- The card appears with a 150 ms fade and rise of 8 pixels; with "reduce motion" on, it simply appears.
- Existing browser tests keep passing; their way of finding buttons is not weakened.
- A-025 in `docs/decisions/agent.md` records panels as world data.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Panel look | A cream card like a cereal box or paper menu: dark text, rounded corners, soft shadow |
| 2 | How much shows behind | Lightly dimmed, about 30% |
| 3 | The Race button | Inside the panel, at its bottom right |
| 4 | Owner looks first | Yes: `guarded`, waits for the owner's look on a phone |
| 6 | Other worlds | The panel matches the world, from the world's data |

## Acceptance scenarios
- **A panel.** Given the menu on both emulated phones, when it shows, then the card is narrower than the screen and shorter than it, centred, with the race scene visible on at least two sides (browser test).
- **Lightly dimmed.** Given the menu, when it shows, then the dim over the scene is 30% opacity (browser test).
- **The breakfast look.** Given the breakfast world, when the menu shows, then the card's background, text and corners are the world's panel values (browser test).
- **Readable.** Given every world, when its panel colours are checked, then text is at least 4.5 to 1 and muted text at least 3 to 1 against the background (unit test).
- **A test world themes it.** Given the test-only world with its own panel colours, when the menu shows, then the card uses them (browser test).
- **Race in the corner.** Given the menu, when it shows, then the Race button is inside the card, at its bottom right (browser test).
- **Works as before.** Given the menu, when each track, laps button, Edit, Copy, Delete track, New track, Race and the gear are used, then each does what it did before (existing browser tests pass).
- **Short phone.** Given a 640 by 320 screen and 20 saved tracks, when the menu shows, then the page does not scroll, the track list scrolls inside the card and every button is at least 44 pixels (browser test).
- **Reduce motion.** Given "reduce motion" on, when the menu opens, then it shows with no animation (browser test).
- **Owner's look.** Given the pull request, when the owner has seen it on a phone, then they approve it before it merges (owner check).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The owner has seen it on a phone and approved it
- [ ] [[racing]] and [[look]] in `docs/current/` describe the panel
- [ ] `make check` passes
