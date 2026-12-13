---
type: spec
status: Specified
epic: "07"
updated: 2026-12-13
---
# Spec 07-03: the builder in the same style

**Status:** Specified — 2026-12-13
**Epic:** [[epic-07]]
**Pass:** later

## Outcome
The builder's palette, buttons, messages and save dialog look like the menu's panel, so building and racing feel like one game.

## Out of scope
Changes to how building works (drag, turn, check, save), a bigger or smaller grid, new pieces, track pictures.

## Business rules
- **The same style** as [[spec-07-01-menu-panel]], from the world's panel data (owner answers #1, #6): the palette and the side buttons sit on world-themed panels beside the grid; the save dialog and "Dispanel changes?" are panels.
- The grid keeps its table look and stays as large as today: no panel covers it.
- Race keeps the accent style of [[spec-03-03-race-button]]; Laps and A to B are one joined row; Menu and Save are secondary buttons.
- Problem messages under the grid read clearly on the dark background.
- **Everything works as today:** same buttons, same building, same touch rules (the grid's cells may still shrink on small phones).
- **The owner looks first** (owner answer #4): `guarded`, open until the owner has seen it on a phone.

## Decided by the agent
- Two panels: the palette on the left, the actions on the right, each the height of its content and at most the grid's height.
- No dim in the builder: there is no race behind it.
- The save dialog and the dispanel question are 07-01's panel, centred, over a 30% dim.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Panel look | A cream card: dark text, rounded corners, soft shadow |
| 4 | Owner looks first | Yes: `guarded`, waits for the owner's look on a phone |
| 6 | Other worlds | The panel matches the world, from the world's data |

## Acceptance scenarios
- **Builder panels.** Given the builder on both emulated phones, when it shows, then the palette and the actions are on panels in the world's panel colours, and the grid is as large as before (browser test).
- **Dialogs.** Given Save, and leaving with unsaved changes, when the dialog or question shows, then it is a panel over a dim (browser test).
- **Works as before.** Given the builder, when tiles are placed, turned, moved and removed and the track is saved and test-driven, then all of it works as before (existing browser tests pass).
- **Small phone.** Given the smallest phone the builder supports today, when it shows, then the whole grid, palette and buttons fit and every target is at least 44 pixels (browser test, as today).
- **Owner's look.** Given the pull request, when the owner has seen it on a phone, then they approve it before it merges (owner check).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The owner has seen it on a phone and approved it
- [ ] [[builder]] in `docs/current/` describes the style
- [ ] `make check` passes
