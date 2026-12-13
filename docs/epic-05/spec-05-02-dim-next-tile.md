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
A player who finds the yellow tint hard to read, or too loud, can choose a dim instead: the next tile is darkened at the same strength. The Next tile setting becomes Off, Tint or Dim, with a strength of 20%, 40% or 60% for the last two.

## Out of scope
A colour of the player's choice, dimming everything but the next tile, using tint and dim together, more than the next tile, any change to which tile counts as next ([[racing]]), a change to the 20/40/60 steps.

## Business rules
- **What is shown** (owner answer #1): with Dim, the next tile itself is darkened: the whole square, in black, at the chosen strength. It is the mirror of the tint, and nothing else on the screen changes.
- **The choice** (owner answer #2): [[settings]] has two rows. "Next tile": Off, Tint or Dim, Off the default. "Strength": 20%, 40% or 60%, 20% at first; it is shown greyed out and cannot be pressed while Next tile is Off.
- **Which tile, and when:** exactly the rule of [[spec-05-01-next-tile]], for both looks: the tile the race is waiting for, the first tile to pass from the countdown on, the start/finish (or finish) tile once every other is counted, the missed tile until it is passed, hidden while the car falls and on the finish screen, shown in the builder's test drive.
- **It never changes the race:** times, laps, best times and ghosts are the same at every look and strength.
- **A change shows at once,** also from the pause menu, and is kept on this device like the other settings.
- **What players already have is kept:** a player who chose 20%, 40% or 60% before this spec keeps that tint at that strength. A player who had Off still has Off.

## Decided by the agent
- Dim is black (`0x000000`) at the chosen opacity, drawn like the tint: the same square, above the track and below the props, the ghost and the car. Whether black at 60% still reads on the dark road is checked by eye when it is built.
- **Saved** in the existing settings entry as `nextTile: 0 | 20 | 40 | 60` (the strength, 0 is Off, unchanged) plus a new `nextTileLook: "tint" | "dim"`. An entry without `nextTileLook`, or with any other value, reads as `"tint"`, so no saved game changes. No format version change: a missing or unknown value already falls back to its default (A-016).
- **In the settings row,** Off means `nextTile: 0`. Choosing Tint or Dim while Off sets the strength to 20% (the first step). Choosing Off keeps the look, and choosing Tint or Dim again after Off returns to 20%; the strength that was set before Off is not remembered.
- **The Strength row** stays visible while Off, greyed out (`disabled`, still named "Strength"), so the screen does not jump when the player changes the look.
- **Button labels:** "Off", "Tint", "Dim", "20%", "40%", "60%". The strength buttons are named "20%" and so on, as today, so existing tests that press them keep their names.
- **Layout:** four rows do not fit the Settings screen at 360 pixels high as it is. The row gaps get tighter and, as a last resort, the rows scroll (as they already can). Every button stays at least 44 by 44 pixels, and a browser test checks that all four rows and Back are on screen at 740 by 360 with the Extra large preview pads.
- The scene draws one square, as today: its colour is set from the look. The scene redraws when the tile, the strength or the look changes (A-014).
- `window.__game` (under `?test`) reports the tinted or dimmed tile as today, and the scene info reports the square's colour name (`"tint"` or `"dim"`), its strength and its tile.
- A tab still running the older game drops `nextTileLook` on its next write, so a Dim goes back to Tint; accepted, since it fails safe.
- `docs/current/settings.md` gets the two rows and the saved entry `{ v: 1, size, controls, nextTile, nextTileLook }`; `docs/current/racing.md` gets the dim.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What does "dimmed" mean? | The next tile itself is darkened, at the same strength as the tint |
| 2 | How is it chosen? | Two rows: Next tile (Off, Tint, Dim) and Strength (20%, 40%, 60%) |

## Acceptance scenarios
- **Tint stays the default.** Given settings saved before this spec with Next tile at 40%, when the game opens, then Next tile shows Tint and Strength shows 40% and a race tints at 40% (unit test for the saved entry, browser test for the race).
- **Off by default.** Given settings never changed, when Settings opens, then Next tile shows Off chosen and Strength is greyed out and cannot be pressed (browser test).
- **Dim a tile.** Given Next tile set to Dim at 40%, when a race starts on both emulated phones, then one tile is dark at 40% and it moves on as the car passes it (browser test).
- **Choosing a look from Off.** Given Next tile Off, when Dim is pressed, then Strength is 20% and pressable and races dim at 20% (browser test).
- **Back to Off.** Given Dim at 60%, when Off is pressed, then no tile is shown and Strength is greyed out (browser test).
- **From the pause menu.** Given a paused race, when Tint is changed to Dim and the race resumes, then the dim shows at once (browser test).
- **Kept.** Given Dim at 60%, when the game is reloaded, then Settings shows Dim and 60% and races dim at 60% (browser test).
- **Bad saved value.** Given a saved entry whose look is missing or "glow", when the game opens, then the look is Tint and the other settings are kept (unit test).
- **Never changes the race.** Given the same controls, when a race is run at Off, at Tint 60% and at Dim 60%, then the times are the same (unit test).
- **Everything fits.** Given a phone 740 by 360 with Extra large buttons, when Settings opens, then all four rows and Back are visible and every button is at least 44 by 44 pixels (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[settings]] and [[racing]] in `docs/current/` describe the look and the strength
- [ ] `make check` passes
