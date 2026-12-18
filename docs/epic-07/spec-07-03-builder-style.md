---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-03: the builder in the same style

**Status:** Complete — 2026-12-18
**Epic:** [[epic-07]]
**Deliverable:** the builder's look: the palette, the action buttons, the messages and the save dialog in `index.html`, `src/style.css` and `src/render/tiles.js`.
**Pass:** later

## Outcome
The builder's palette, buttons, messages and save dialog look like the menu's panel, so building and racing feel like one game.

## Out of scope
Changes to how building works (drag, turn, check, save), a bigger or smaller grid, new pieces, track pictures.

## Contract
**Provides:** nothing to other specs; the builder works as before.

**Needs:** `World.panel`, the shared panel and the dialog panel of [[spec-07-01-menu-panel]], and the builder of [[spec-02-04-builder]]. Written after the build, from the code as shipped.

## Business rules
- **The same style** as [[spec-07-01-menu-panel]], from the world's panel data (owner answers #1, #6): the palette and the side buttons sit on world-themed panels beside the grid; the save dialog and "Discard changes?" are panels.
- The grid keeps its table look and stays as large as today: no panel covers it. On the smallest phone (568 by 320) the cells may shrink from 32 to about 30 pixels so the panels get padding and 44-pixel targets; larger phones keep today's size (owner answer #7). On any phone where the width sets the cell size (such as 664 by 390, 640 by 360, 667 by 375), the cells shrink by just the panels' padding, about 40 to 37 pixels; where the height sets it (such as Pixel 7), they stay the same (owner answer #8).
- Race keeps the accent style of [[spec-03-03-race-button]]; Laps and A to B are one joined row; Menu and Save are secondary buttons.
- Problem messages under the grid read clearly on the dark background.
- **Everything works as today:** same buttons, same building, same touch rules (the grid's cells may still shrink on small phones).
- **The owner looks first** (owner answer #4): `guarded`, open until the owner has seen it on a phone.

## Decided by the agent
- Two panels: the palette on the left, the actions on the right, each the height of its content and at most the grid's height.
- No dim in the builder: there is no race behind it.
- The save dialog and the discard question are 07-01's panel, centred, over a 30% dim.
- Built after 07-01, which brings `World.panel`, the shared panel and the dialog panel.
- "Discard changes?" is already restyled by 07-01 (its owner answer #11); this spec reuses it and does not restyle it again.
- The builder's dark background stays; problem messages get a colour held at 4.5 to 1 against it by the contrast unit test.
- Menu and Save use 07-02's secondary style, outlined in the panel's border colour.
- Laps and A to B use the menu's joined-row laps style from 07-01, the chosen one filled in the accent colour.
- Palette pieces keep their table-coloured squares on the cream panel.
- The narrow builder panels get a smaller corner radius than the menu panel.
- "Save track" stays the main accent button in the save dialog; "Save anyway" keeps the same style.
- While the save dialog or "Discard changes?" shows, the builder behind is `inert` and taps on the dim do nothing, so nothing behind a dialog can fire twice or be reached with Tab.
- A second tap on Save while the dialog is open lands on the dim and does nothing.
- The existing 568 by 320 test in `e2e/builder.spec.js` stays as written; a new check adds that each panel lies inside the screen and does not overlap the grid.
- `docs/current/builder.md` gets one line on the panels.
- A double tap on "Save track" or "Save anyway" saves once: the first tap closes the dialog, and the builder stays `inert` until it has closed.
- The palette panel may be as tall as the grid plus the problem line (at 568 by 320, five 44-pixel pieces need about 260 pixels against a 240-pixel grid); this replaces "at most the grid's height" for the palette.
- Laps and A to B are one joined row in the actions panel, each half at least 44 pixels wide, with a smaller font if "A to B" does not fit.
- The panels' padding and gaps are set so the existing 568 by 320 test in `e2e/builder.spec.js` passes as written.
- Race in the builder keeps its second line and its "…" cut (A-020), whatever width the actions panel gives it.
- Built after 07-02 as well as 07-01, since Menu and Save use 07-02's secondary style.
- On 568 by 320 with the on-screen keyboard open, the save dialog keeps the name field visible above the keyboard, as today.
- Error and warning text inside the save dialog ("name taken", "Could not save on this phone", the best-times warning) uses 07-01's panel text colours, held at 4.5 to 1 by the contrast unit test.
- Android back or Escape while a dialog shows behaves as today; no new handling.
- The panel colours reach CSS from `World.panel` through `src/render/tiles.js`, as 07-01 does; no new module or setting.

- The grid's room is 212 pixels wide beside the panels (184 before): 568 by 320 gets cells of about 29.7 pixels, 664 by 390 about 37.7; Pixel 7 is unchanged.
- The problem line is yellow (`#ffd166`, `--problem`) on the builder's `#101820`; a unit test holds 4.5 to 1.
- After a dialog closes the builder stays `inert` for 300 ms, so a double tap cannot reach a tile; "Discard changes?" shuts the builder the same way.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Panel look | A cream card: dark text, rounded corners, soft shadow |
| 4 | Owner looks first | Yes: `guarded`, waits for the owner's look on a phone |
| 6 | Other worlds | The panel matches the world, from the world's data |
| 7 | Smaller cells on the smallest phone | Yes: about 30 pixels on 568 by 320 only; larger phones keep today's size |
| 8 | Shrink cells by the panels' padding on other width-bound phones | Yes, wherever width sets the cell size; height-bound phones keep today's size |

## Acceptance scenarios
- **Builder panels.** Given the builder on both emulated phones, when it shows, then the palette and the actions are on panels in the world's panel colours, and the grid is as large as before on Pixel 7, and on iPhone 14 every cell still shows with the cells shrunk by no more than the panels' padding; on 568 by 320 each panel is inside the screen, does not overlap the grid, and every button is at least 44 pixels (browser test).
- **Dialogs.** Given Save, and leaving with unsaved changes, when the dialog or question shows, then it is a panel over a dim (browser test).
- **Works as before.** Given the builder, when tiles are placed, turned, moved and removed and the track is saved and test-driven, then all of it works as before (existing browser tests pass).
- **Small phone.** Given the smallest phone the builder supports today, when it shows, then the whole grid, palette and buttons fit and every target is at least 44 pixels (browser test, as today).
- **Owner's look.** Given the pull request, when the owner has seen it on a phone, then they approve it before it merges (owner check).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The owner has seen it on a phone and approved it
- [x] [[builder]] in `docs/current/` describes the style
- [x] `make check` passes
