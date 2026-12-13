---
type: spec
status: Specified
epic: "05"
updated: 2026-12-13
---
# Spec 05-02: dim the next tile

**Status:** Specified — 2026-12-13
**Epic:** [[epic-05]]
**Pass:** later

## Outcome
A player who finds the yellow tint hard to read, or too loud, can choose a dim instead: the next tile is darkened. The Next tile setting becomes one scale from −60% to 60%: below Off the tile is dimmed, above Off it is tinted, at the same strengths.

## Out of scope
A colour of the player's choice, dimming everything but the next tile, using tint and dim together, more than the next tile, any change to which tile counts as next ([[racing]]), steps other than 20, 40 and 60.

## Business rules
- **One scale** (owner answers #2 and #3): the setting "Next tile" has seven choices in one row: −60%, −40%, −20%, Off, 20%, 40%, 60%. Off is the default and stays in the middle. A plus (shown with no sign, as today) tints; a minus dims.
- **What is shown** (owner answer #1): a dimmed tile is the next tile itself darkened: the whole square, in black, at the strength given by the number without its sign. It is the mirror of the tint, and nothing else on the screen changes.
- **Which tile, and when:** exactly the rule of [[spec-05-01-next-tile]], for tint and dim alike: the tile the race is waiting for, the first tile to pass from the countdown on, the start/finish (or finish) tile once every other is counted, the missed tile until it is passed, hidden while the car falls and on the finish screen, shown in the builder's test drive.
- **It never changes the race:** times, laps, best times and ghosts are the same at every choice.
- **A change shows at once,** also from the pause menu, and is kept on this device like the other settings.
- **What players already have is kept:** a saved 20%, 40% or 60% is still that tint, and a saved Off is still Off.

## Decided by the agent
- A dimmed tile is black (`0x000000`) at the chosen opacity, drawn like the tint: the same square, above the track and below the props, the ghost and the car. Whether black at 60% still reads on the dark road is checked by eye when it is built.
- **Saved** in the existing settings entry as `nextTile`, now one of −60, −40, −20, 0, 20, 40, 60; no new field and no format version change. Any other value reads as 0, as today (A-016). Negative numbers are what dim means.
- **Labels:** "−60%", "−40%", "−20%", "Off", "20%", "40%", "60%" (a true minus sign, U+2212), so the existing tint buttons keep their names. The row's accessible name is "Next tile, minus dims, plus tints", so a screen reader gets the meaning of the sign.
- **Layout:** seven buttons fit one row by making the buttons of this row narrower (less padding, a slightly smaller font) but never under 44 by 44 pixels. A browser test checks that the row and Back are on screen at 667 by 375 and at 740 by 360 with the Extra large preview pads.
- The scene draws one square, as today; its colour is set from the sign. The scene redraws when the tile, the strength or the sign changes (A-014).
- `window.__game` (under `?test`) reports the tile as today; the scene info reports the square's look (`"tint"` or `"dim"`), its strength and its tile.
- A tab still running the older game reads a saved dim as Off and, on its next write, keeps it Off; accepted, since it fails safe.
- `docs/current/settings.md` gets the seven-choice row; `docs/current/racing.md` gets the dim.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What does "dimmed" mean? | The next tile itself is darkened, at the same strength as the tint |
| 2 | How is it chosen? | First: two rows (look, then strength). Then replaced by the owner: one row, −60%, −40%, −20%, Off, 20%, 40%, 60%; the minus side dims |
| 3 | Which sign is which? | Dimming is the opposite of tinting: minus dims, plus tints |

## Acceptance scenarios
- **Tint stays as it was.** Given settings saved before this spec with Next tile at 40%, when the game opens, then the row shows 40% chosen and a race tints at 40% (unit test for the saved entry, browser test for the race).
- **Off by default.** Given settings never changed, when Settings opens, then the row shows seven choices with Off chosen (browser test).
- **Dim a tile.** Given −40% chosen, when a race starts on both emulated phones, then one tile is dark at 40% and it moves on as the car passes it (browser test).
- **From the pause menu.** Given a paused race with 20% chosen, when −60% is chosen and the race resumes, then the dim shows at once (browser test).
- **Kept.** Given −60% chosen, when the game is reloaded, then Settings shows −60% and races dim at 60% (browser test).
- **Bad saved value.** Given a saved entry whose Next tile is 35, −35, −100 or "−40", when the game opens, then Next tile is Off and the other settings are kept (unit test).
- **The row's name.** Given Settings open, then the row is named "Next tile, minus dims, plus tints" and its seven buttons are named "−60%" to "60%" with Off in the middle (browser test).
- **Never changes the race.** Given the same controls, when a race is run at Off, at 60% and at −60%, then the times are the same (unit test).
- **Everything fits.** Given a phone 667 by 375 and one 740 by 360 with Extra large buttons, when Settings opens, then all three rows and Back are visible and every button is at least 44 by 44 pixels (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[settings]] and [[racing]] in `docs/current/` describe the scale
- [ ] `make check` passes
